//! Writes a database url from typed fields, the one spelling every renderer in this crate uses.

use std::fmt;

use percent_encoding::{AsciiSet, NON_ALPHANUMERIC, utf8_percent_encode};

use crate::source::Target;

/// Every byte RFC 3986 does not call unreserved. The `url` crate, libpq and PgBouncer's clients all
/// percent-decode credentials, the database and query values, and libpq reads `+` as itself, so this set is
/// safe for every reader.
const NOT_UNRESERVED: &AsciiSet = &NON_ALPHANUMERIC
    .remove(b'-')
    .remove(b'.')
    .remove(b'_')
    .remove(b'~');

/// The one server a target names, `host[:port]`.
pub(crate) struct Server<'a>(pub &'a Target);

impl fmt::Display for Server<'_> {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        let Self(target) = self;
        match target.host.contains(':') {
            true => write!(formatter, "[{}]", target.host)?,
            false => write!(formatter, "{}", target.host)?,
        }
        match target.port {
            Some(port) => write!(formatter, ":{port}"),
            None => Ok(()),
        }
    }
}

/// `scheme://[user[:password]@]server/database[?pairs]`, with no fragment.
pub(crate) fn write_url<'a>(
    formatter: &mut fmt::Formatter<'_>,
    target: &Target,
    server: impl fmt::Display,
    pairs: impl IntoIterator<Item = (&'a str, &'a str)>,
) -> fmt::Result {
    let scheme: &'static str = target.scheme.into();
    write!(formatter, "{scheme}://{}", encode(&target.username))?;
    if let Some(password) = &target.password {
        write!(formatter, ":{}", encode(password.expose()))?;
    }
    if !target.username.is_empty() || target.password.is_some() {
        write!(formatter, "@")?;
    }
    write!(
        formatter,
        "{server}/{}",
        encode(target.database.as_deref().unwrap_or_default())
    )?;
    pairs
        .into_iter()
        .enumerate()
        .try_for_each(|(index, (name, value))| {
            let separator = if index == 0 { '?' } else { '&' };
            write!(formatter, "{separator}{}={}", encode(name), encode(value))
        })
}

fn encode(text: &str) -> percent_encoding::PercentEncode<'_> {
    utf8_percent_encode(text, NOT_UNRESERVED)
}
