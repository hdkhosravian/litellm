//! The operator's URL, parsed once into the decoded fields every consumer reads.

use litellm_secret_value::SecretValue;
use percent_encoding::percent_decode_str;
use std::path::PathBuf;
use url::{Host, Url};

use crate::{
    Error,
    source::{Key, Query, Setting},
    tls::{Requested, Server},
};

pub(crate) const DEFAULT_PORT: u16 = 5432;

#[derive(Clone, Copy, Debug, PartialEq, Eq, strum::EnumString, strum::IntoStaticStr)]
#[strum(serialize_all = "lowercase")]
pub(crate) enum Scheme {
    Postgresql,
    Postgres,
}

/// Where a url connects and as whom, decoded. A host or a user the url leaves out is empty, and a consumer
/// that needs a port or a database supplies its own default.
#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) struct Target {
    pub scheme: Scheme,
    pub host: String,
    pub port: Option<u16>,
    pub username: String,
    pub password: Option<SecretValue>,
    pub database: Option<String>,
}

/// A database url every consumer can read: its target, its ordered settings, and the TLS they ask for.
#[derive(Debug)]
pub struct DatabaseUrl {
    pub(crate) setting: Setting,
    pub(crate) target: Target,
    pub(crate) query: Query,
    pub(crate) tls: Requested,
}

impl DatabaseUrl {
    pub fn parse(setting: Setting, text: &str) -> Result<Self, Error> {
        let url = Url::parse(text).map_err(|error| match error {
            url::ParseError::EmptyHost => Error::Incomplete { setting },
            _ => Error::Url { setting },
        })?;
        let query = Query::from_url(&url);
        Ok(Self::from_fields(
            setting,
            Target::read(setting, &url)?,
            query,
        ))
    }

    pub(crate) fn from_fields(setting: Setting, target: Target, query: Query) -> Self {
        Self {
            setting,
            target,
            tls: Requested::read(&query),
            query,
        }
    }

    /// The pool needs both. quaint and libpq fill in what a url leaves out, so the writers do not ask for them.
    pub(crate) fn require_host_and_user(&self) -> Result<(), Error> {
        match self.target.host.is_empty() || self.target.username.is_empty() {
            true => Err(Error::Incomplete {
                setting: self.setting,
            }),
            false => Ok(()),
        }
    }

    pub(crate) fn server(&self) -> Server {
        match self.query.get(Key::Host) {
            Some(path) => Server::Socket(PathBuf::from(path)),
            None => Server::Tcp {
                host: self.target.host.clone(),
                port: self.target.port.unwrap_or(DEFAULT_PORT),
            },
        }
    }
}

impl Target {
    fn read(setting: Setting, url: &Url) -> Result<Self, Error> {
        let scheme = url.scheme().parse().map_err(|_| Error::Scheme {
            setting,
            scheme: url.scheme().to_owned(),
        })?;
        let host = match url.host() {
            Some(Host::Domain(name)) => name.to_lowercase(),
            Some(Host::Ipv4(address)) => address.to_string(),
            Some(Host::Ipv6(address)) => address.to_string(),
            None => String::new(),
        };
        Ok(Self {
            scheme,
            host,
            port: url.port(),
            username: percent_decode(url.username()),
            password: url
                .password()
                .map(percent_decode)
                .filter(|password| !password.is_empty())
                .map(SecretValue::new),
            database: Some(percent_decode(url.path().trim_start_matches('/')))
                .filter(|database| !database.is_empty()),
        })
    }
}

fn percent_decode(text: &str) -> String {
    percent_decode_str(text).decode_utf8_lossy().into_owned()
}

#[cfg(test)]
mod tests {
    use rstest::rstest;

    use super::DatabaseUrl;
    use crate::Setting;

    const CLEAN: &str = "postgresql://u@db/x?sslmode=require&schema=s";

    #[rstest]
    #[case::leading_and_trailing_space(" postgresql://u@db/x?sslmode=require&schema=s \n")]
    #[case::tabs_and_line_breaks("postgresql://u@d\tb/x?ssl\nmode=require&schema=s\r")]
    #[case::scheme_in_upper_case("POSTGRESQL://u@db/x?sslmode=require&schema=s")]
    fn a_url_spelled_loosely_reads_as_its_clean_spelling(#[case] text: &str) {
        let loose = DatabaseUrl::parse(Setting::DatabaseUrl, text).unwrap();
        let clean = DatabaseUrl::parse(Setting::DatabaseUrl, CLEAN).unwrap();

        assert_eq!(loose.query, clean.query);
        assert_eq!(loose.target, clean.target);
    }
}
