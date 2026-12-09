//! The url a libpq client such as psycopg connects with, for the url quaint connects with. libpq reads
//! `sslcert` as a client certificate where quaint reads it as the CA, and refuses quaint's own keys.

use std::fmt;

use crate::{
    Error, Setting, render,
    source::{DatabaseUrl, Key, SslModeText, Target},
    tls::{Requested, Tls},
};

/// The CA libpq verifies against and the mode it verifies in, when the url carries a quaint CA in `sslcert`.
#[derive(Debug, Default)]
struct LibpqTls {
    root_certs: Vec<String>,
    mode: Option<String>,
}

/// What libpq connects with, rendered as its url by `Display`.
#[derive(Debug)]
pub struct ConnectOptions {
    target: Target,
    servers: String,
    pairs: Vec<(Key, String)>,
    tls: LibpqTls,
}

impl fmt::Display for ConnectOptions {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        let pairs = self
            .pairs
            .iter()
            .map(|(key, value)| (*key, value.as_str()))
            .chain(
                self.tls
                    .root_certs
                    .iter()
                    .map(|path| (Key::Sslrootcert, path.as_str())),
            )
            .chain(self.tls.mode.as_deref().map(|mode| (Key::Sslmode, mode)))
            .map(|(key, value)| (<&'static str>::from(key), value));
        render::write_url(formatter, &self.target, &self.servers, pairs)
    }
}

/// Whether `text` is a url at all. libpq also reads `key=value` connection strings, which carry no scheme and
/// which a libpq client reads as written.
pub fn is_url(text: &str) -> bool {
    !matches!(
        url::Url::parse(text),
        Err(url::ParseError::RelativeUrlWithoutBase)
    )
}

/// A url's server list as libpq reads it, `host[:port],...`, and the url with one plain host in its place. The
/// list may name several hosts, an IPv6 zone, a socket directory or nothing, which the `url` crate refuses.
/// `None` is a list libpq cannot read, for which it would print the whole url, password included.
fn split_servers(text: &str) -> Option<(String, String)> {
    let text = text
        .trim_matches(|character: char| character <= ' ')
        .replace(['\t', '\n', '\r'], "");
    let (scheme, rest) = text.split_once("://")?;
    let (authority, tail) = rest.split_at(rest.find(['/', '?', '#']).unwrap_or(rest.len()));
    let (userinfo, servers) = authority.rsplit_once('@').unwrap_or(("", authority));
    servers.split(',').all(is_server).then(|| {
        (
            servers.to_owned(),
            format!("{scheme}://{userinfo}@localhost{tail}"),
        )
    })
}

/// Whether libpq reads `text` as `[host][:port]`, with any IPv6 address in closed brackets.
fn is_server(text: &str) -> bool {
    let after_host = match text.strip_prefix('[') {
        Some(rest) => rest
            .split_once(']')
            .filter(|(address, _)| !address.is_empty())
            .map(|(_, after)| after),
        None => Some(&text[text.find(':').unwrap_or(text.len())..]),
    };
    after_host.is_some_and(|after| match after.strip_prefix(':') {
        Some(port) => port.is_empty() || port.parse::<u16>().is_ok(),
        None => after.is_empty(),
    })
}

/// What libpq connects with for the url `text`, read from the variable `setting` names.
pub fn connect_options(setting: Setting, text: &str) -> Result<ConnectOptions, Error> {
    let (servers, one_server) = split_servers(text).ok_or(Error::Url { setting })?;
    let url = DatabaseUrl::parse(setting, &one_server)?;
    let (pairs, tls) = libpq_pairs(&url);
    Ok(ConnectOptions {
        target: url.target,
        servers,
        pairs,
        tls,
    })
}

/// The url's nonempty pairs that libpq reads. A url that carries a quaint CA in `sslcert` and no `sslkey`
/// has it moved back to `sslrootcert` when the url verifies, and dropped when it does not. quaint verifies
/// chain and hostname, which libpq does only in `verify-full`, so that is the mode a verifying url gets.
/// A url that carries `sslkey` already speaks libpq's client certificate dialect and keeps its TLS keys.
fn libpq_pairs(url: &DatabaseUrl) -> (Vec<(Key, String)>, LibpqTls) {
    let pairs: Vec<(Key, String)> = url
        .query
        .pairs()
        .filter(|(_, value)| !value.is_empty())
        .filter_map(|(name, value)| Some((name.parse::<Key>().ok()?, value.to_owned())))
        .filter(|(key, _)| key.class().read_by_libpq())
        .collect();
    let has = |wanted: Key| pairs.iter().any(|(key, _)| *key == wanted);
    if !has(Key::Sslcert) || has(Key::Sslkey) {
        return (pairs, LibpqTls::default());
    }
    let verifies = matches!(
        url.tls,
        Requested::Tls(Tls::Required(Some(_))) | Requested::QuaintVerifyIfOffered(_)
    );
    let tls = match verifies {
        true => LibpqTls {
            root_certs: pairs
                .iter()
                .filter(|(key, _)| *key == Key::Sslcert && !has(Key::Sslrootcert))
                .map(|(_, path)| path.clone())
                .collect(),
            mode: Some(<&str>::from(SslModeText::VerifyFull).to_owned()),
        },
        false => LibpqTls {
            root_certs: Vec::new(),
            mode: pairs
                .iter()
                .find(|(key, _)| *key == Key::Sslmode)
                .map(|(_, mode)| mode.clone()),
        },
    };
    let kept = pairs
        .into_iter()
        .filter(|(key, _)| !matches!(key, Key::Sslcert | Key::Sslmode))
        .collect();
    (kept, tls)
}

#[cfg(test)]
mod tests {
    use rstest::rstest;

    use super::connect_options;

    fn libpq_url(url: &str) -> String {
        connect_options(crate::Setting::DatabaseUrl, url)
            .unwrap()
            .to_string()
    }

    #[rstest]
    #[case::quaint_keys_dropped_and_libpq_keys_kept(
        "postgresql://u@pooler:6543/db?schema=tenant&pgbouncer=true&connection_limit=5&connect_timeout=3&channel_binding=require&options=-c%20statement_timeout%3D5000",
        "postgresql://u@pooler:6543/db?connect_timeout=3&channel_binding=require&options=-c%20statement_timeout%3D5000"
    )]
    #[case::unknown_keys_dropped(
        "postgresql://u@writer/db?sslcrl=/crl.pem&connect_timeout=3",
        "postgresql://u@writer/db?connect_timeout=3"
    )]
    #[case::repeated_keys_keep_their_order(
        "postgresql://u@writer/db?application_name=a&connect_timeout=3&application_name=b",
        "postgresql://u@writer/db?application_name=a&connect_timeout=3&application_name=b"
    )]
    #[case::socket_host(
        "postgresql://u@localhost/db?host=/run/postgresql&sslmode=disable",
        "postgresql://u@localhost/db?host=%2Frun%2Fpostgresql&sslmode=disable"
    )]
    #[case::tcp_host(
        "postgresql://u@ignored:5433/db?host=10.0.0.1",
        "postgresql://u@ignored:5433/db?host=10.0.0.1"
    )]
    #[case::a_space_is_encoded_and_a_plus_is_kept(
        "postgresql://u@writer/db?application_name=a+b&options=-c%20x%3D1",
        "postgresql://u@writer/db?application_name=a%20b&options=-c%20x%3D1"
    )]
    #[case::an_unverified_mode_is_passed_on_as_written(
        "postgresql://u@writer/db?sslmode=allow",
        "postgresql://u@writer/db?sslmode=allow"
    )]
    #[case::empty_values_are_dropped(
        "postgresql://u@writer/db?connect_timeout=&application_name=billing",
        "postgresql://u@writer/db?application_name=billing"
    )]
    #[case::a_ca_without_verification_leaves_libpq_its_defaults(
        "postgresql://u@writer/db?sslcert=/ca.pem",
        "postgresql://u@writer/db"
    )]
    #[case::strict_becomes_verify_full_with_the_ca_as_root(
        "postgresql://u@writer/db?sslmode=require&sslcert=/ca.pem&sslaccept=strict",
        "postgresql://u@writer/db?sslrootcert=%2Fca.pem&sslmode=verify-full"
    )]
    #[case::an_accept_mode_neither_dialect_knows_verifies_as_prisma_does(
        "postgresql://u@writer/db?sslmode=require&sslcert=/ca.pem&sslaccept=yes",
        "postgresql://u@writer/db?sslrootcert=%2Fca.pem&sslmode=verify-full"
    )]
    #[case::the_last_accept_mode_wins(
        "postgresql://u@writer/db?sslmode=require&sslcert=/ca.pem&sslaccept=accept_invalid_certs&sslaccept=strict",
        "postgresql://u@writer/db?sslrootcert=%2Fca.pem&sslmode=verify-full"
    )]
    #[case::disable_stays_off(
        "postgresql://u@writer/db?sslmode=disable&sslcert=/ca.pem&sslaccept=strict",
        "postgresql://u@writer/db?sslmode=disable"
    )]
    #[case::prefer_with_verification_becomes_verify_full(
        "postgresql://u@writer/db?sslmode=prefer&sslaccept=strict&sslcert=/ca.pem",
        "postgresql://u@writer/db?sslrootcert=%2Fca.pem&sslmode=verify-full"
    )]
    #[case::an_explicit_root_cert_wins_over_the_quaint_ca(
        "postgresql://u@writer/db?sslmode=require&sslrootcert=/ca.pem&sslcert=/pinned.pem&sslaccept=strict",
        "postgresql://u@writer/db?sslrootcert=%2Fca.pem&sslmode=verify-full"
    )]
    #[case::every_quaint_ca_becomes_a_root_cert(
        "postgresql://u@writer/db?sslcert=/a.pem&sslcert=/b.pem&sslaccept=strict",
        "postgresql://u@writer/db?sslrootcert=%2Fa.pem&sslrootcert=%2Fb.pem&sslmode=verify-full"
    )]
    #[case::a_query_left_empty_is_dropped(
        "postgresql://u@writer/db?schema=x",
        "postgresql://u@writer/db"
    )]
    #[case::a_fragment_is_dropped_since_libpq_reads_it_into_the_database_name(
        "postgresql://u@writer/db?sslmode=require#frag",
        "postgresql://u@writer/db?sslmode=require"
    )]
    #[case::a_trailing_newline_is_not_part_of_the_query(
        "postgresql://u@writer/db?sslmode=require\n",
        "postgresql://u@writer/db?sslmode=require"
    )]
    #[case::a_trailing_space_is_not_part_of_the_value(
        "postgresql://u@writer/db?sslmode=require ",
        "postgresql://u@writer/db?sslmode=require"
    )]
    #[case::a_mixed_case_scheme_is_lowercased_for_psycopg(
        "PostgreSQL://u@writer/db?sslmode=require",
        "postgresql://u@writer/db?sslmode=require"
    )]
    #[case::an_upper_case_scheme_with_a_user_is_lowercased_for_psycopg(
        "POSTGRES://u@writer/db?connect_timeout=3",
        "postgres://u@writer/db?connect_timeout=3"
    )]
    #[case::an_empty_query_is_dropped("postgresql://u@writer/db?", "postgresql://u@writer/db")]
    #[case::a_client_certificate_url_is_left_to_libpq(
        "postgresql://u@writer/db?sslmode=verify-full&sslrootcert=/ca.pem&sslcert=/client.crt&sslkey=/client.key",
        "postgresql://u@writer/db?sslmode=verify-full&sslrootcert=%2Fca.pem&sslcert=%2Fclient.crt&sslkey=%2Fclient.key"
    )]
    #[case::a_bracketed_ipv6_host_is_kept(
        "postgresql://writer@[::1]:5433/db?connect_timeout=3",
        "postgresql://writer@[::1]:5433/db?connect_timeout=3"
    )]
    #[case::several_hosts_keep_their_ports(
        "postgresql://u@a:5433,b:5434/db?target_session_attrs=read-write&connection_limit=5",
        "postgresql://u@a:5433,b:5434/db?target_session_attrs=read-write"
    )]
    #[case::an_ipv6_zone_is_kept(
        "postgresql://u@[fe80::1%25eth0]:5433/db?connection_limit=5",
        "postgresql://u@[fe80::1%25eth0]:5433/db"
    )]
    #[case::a_socket_path_in_the_host_keeps_its_case(
        "postgresql://u@%2FRun%2Fpg/db?connection_limit=5",
        "postgresql://u@%2FRun%2Fpg/db"
    )]
    #[case::a_user_and_a_socket_with_no_host(
        "postgresql://u@/db?host=/run/pg&connection_limit=5",
        "postgresql://u@/db?host=%2Frun%2Fpg"
    )]
    #[case::no_user_and_no_host(
        "postgresql:///db?host=/run/pg&requirepeer=postgres",
        "postgresql:///db?host=%2Frun%2Fpg&requirepeer=postgres"
    )]
    #[case::no_user(
        "postgresql://writer/db?connection_limit=5&sslmode=require&sslcert=/ca.pem&sslaccept=strict",
        "postgresql://writer/db?sslrootcert=%2Fca.pem&sslmode=verify-full"
    )]
    fn a_quaint_url_becomes_the_url_libpq_reads(#[case] url: &str, #[case] expected: &str) {
        assert_eq!(libpq_url(url), expected);
    }

    #[rstest]
    fn credentials_are_reencoded_for_libpq() {
        let url = |password: &str| {
            let userinfo = ["u", password].join(":");
            format!("postgresql://{userinfo}@writer:5433/litellm")
        };

        assert_eq!(
            libpq_url(&url(&["wr ong", "'p%zw"].concat())),
            url(&["wr%20ong", "%27p%25zw"].concat())
        );
    }
}
