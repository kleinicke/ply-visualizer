//! A small XML tree for the headers of microscopy files (LIF, CZI) and the
//! entity decoding ND2's own reader shares.

// ND2 on its own uses the two text helpers only.
#![cfg_attr(not(any(feature = "lif", feature = "czi")), allow(dead_code))]

use crate::DecodeError;

/// Replace the predefined entities and numeric character references. Anything
/// else after an `&` is kept as it is.
pub(crate) fn unescape_xml(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    let mut rest = text;
    while let Some(at) = rest.find('&') {
        out.push_str(&rest[..at]);
        rest = &rest[at..];
        let entity = rest.find(';').map(|end| &rest[1..end]);
        let decoded = entity.and_then(|entity| match entity {
            "lt" => Some('<'),
            "gt" => Some('>'),
            "quot" => Some('"'),
            "apos" => Some('\''),
            "amp" => Some('&'),
            _ => {
                let number = entity.strip_prefix('#')?;
                let code = match number.strip_prefix(['x', 'X']) {
                    Some(hex) => u32::from_str_radix(hex, 16),
                    None => number.parse(),
                };
                char::from_u32(code.ok()?)
            }
        });
        match (decoded, entity) {
            (Some(character), Some(entity)) => {
                out.push(character);
                rest = &rest[entity.len() + 2..];
            }
            _ => {
                out.push('&');
                rest = &rest[1..];
            }
        }
    }
    out.push_str(rest);
    out
}

/// The `>` that ends the tag starting at `open`; one inside a quoted
/// attribute value does not.
pub(crate) fn tag_end(bytes: &[u8], open: usize) -> Option<usize> {
    let mut quote = None;
    for (at, &byte) in bytes.iter().enumerate().skip(open) {
        match quote {
            Some(open_quote) if byte == open_quote => quote = None,
            Some(_) => {}
            None if byte == b'>' => return Some(at),
            None if byte == b'"' || byte == b'\'' => quote = Some(byte),
            None => {}
        }
    }
    None
}

/// An element with its attributes, child elements and own text.
#[derive(Debug)]
pub(crate) struct Node {
    pub name: String,
    attributes: Vec<(String, String)>,
    pub children: Vec<Node>,
    pub text: String,
}

impl Node {
    pub(crate) fn attribute(&self, key: &str) -> Option<&str> {
        self.attributes
            .iter()
            .find(|(k, _)| k.eq_ignore_ascii_case(key))
            .map(|(_, v)| v.as_str())
    }

    pub(crate) fn number(&self, key: &str) -> Option<f64> {
        self.attribute(key)
            .and_then(|v| v.trim().parse::<f64>().ok())
    }

    pub(crate) fn child(&self, name: &str) -> Option<&Node> {
        self.children
            .iter()
            .find(|c| c.name.eq_ignore_ascii_case(name))
    }

    /// Follow a chain of single child names.
    pub(crate) fn path(&self, names: &[&str]) -> Option<&Node> {
        let mut node = self;
        for name in names {
            node = node.child(name)?;
        }
        Some(node)
    }

    pub(crate) fn children_named<'a>(&'a self, name: &'a str) -> impl Iterator<Item = &'a Node> {
        self.children
            .iter()
            .filter(move |c| c.name.eq_ignore_ascii_case(name))
    }
}

/// Parse a tag's attribute list (`a="1" b="2"`).
fn parse_attributes(body: &str) -> Vec<(String, String)> {
    let mut out = Vec::new();
    let bytes = body.as_bytes();
    let mut i = 0usize;
    while i < bytes.len() {
        while i < bytes.len() && bytes[i].is_ascii_whitespace() {
            i += 1;
        }
        let start = i;
        while i < bytes.len() && bytes[i] != b'=' && !bytes[i].is_ascii_whitespace() {
            i += 1;
        }
        if start == i {
            break;
        }
        let key = body[start..i].to_string();
        while i < bytes.len() && bytes[i].is_ascii_whitespace() {
            i += 1;
        }
        if i >= bytes.len() || bytes[i] != b'=' {
            continue;
        }
        i += 1;
        while i < bytes.len() && bytes[i].is_ascii_whitespace() {
            i += 1;
        }
        if i >= bytes.len() || (bytes[i] != b'"' && bytes[i] != b'\'') {
            continue;
        }
        let quote = bytes[i];
        i += 1;
        let value_start = i;
        while i < bytes.len() && bytes[i] != quote {
            i += 1;
        }
        let value = unescape_xml(&body[value_start..i.min(body.len())]);
        out.push((key, value));
        i += 1;
    }
    out
}

/// Nesting beyond this is damage, not a folder structure, and would overflow
/// the stack of the functions that walk (and drop) the tree.
const MAX_XML_DEPTH: usize = 256;

/// Reads a document, tolerant of what microscopes write: unclosed elements of
/// a truncated document are closed at its end. `what` names it in errors.
pub(crate) fn parse_xml(text: &str, what: &str) -> Result<Node, DecodeError> {
    let bytes = text.as_bytes();
    let mut cursor = 0usize;
    let mut stack: Vec<Node> = Vec::new();
    let mut root: Option<Node> = None;
    let close = |stack: &mut Vec<Node>, root: &mut Option<Node>| {
        if let Some(done) = stack.pop() {
            match stack.last_mut() {
                Some(parent) => parent.children.push(done),
                None => *root = Some(done),
            }
        }
    };
    while let Some(open) = text[cursor..].find('<').map(|at| cursor + at) {
        if let Some(node) = stack.last_mut() {
            let content = text[cursor..open].trim();
            if !content.is_empty() {
                node.text.push_str(&unescape_xml(content));
            }
        }
        if text[open..].starts_with("<!--") {
            let Some(end) = text[open..].find("-->") else {
                break;
            };
            cursor = open + end + 3;
            continue;
        }
        let Some(end) = tag_end(bytes, open) else {
            break;
        };
        let tag = &text[open + 1..end];
        cursor = end + 1;
        if tag.starts_with(['?', '!']) {
            continue;
        }
        if tag.starts_with('/') {
            // Close the innermost element, whatever its name: a mismatched
            // close must not discard a whole subtree.
            close(&mut stack, &mut root);
            continue;
        }
        let body = tag.trim_end_matches('/');
        let name_end = body.find(char::is_whitespace).unwrap_or(body.len());
        stack.push(Node {
            name: body[..name_end].to_string(),
            attributes: parse_attributes(&body[name_end..]),
            children: Vec::new(),
            text: String::new(),
        });
        if stack.len() > MAX_XML_DEPTH {
            return Err(DecodeError::new(format!("{what} XML is nested too deeply")));
        }
        if tag.ends_with('/') {
            close(&mut stack, &mut root);
        }
    }
    // Unwind anything left open by a truncated document.
    while !stack.is_empty() {
        close(&mut stack, &mut root);
    }
    root.ok_or_else(|| DecodeError::new(format!("{what} XML is unreadable")))
}

#[cfg(test)]
mod tests {
    use super::parse_attributes;

    /// U+0085 and U+00A0 are Unicode whitespace, and their low bytes are UTF-8
    /// continuation bytes: testing single bytes as chars split `ą` (C4 85) and
    /// sliced the header mid-character, a panic that trapped the WASM module.
    #[test]
    fn attributes_with_non_ascii_names_do_not_split_characters() {
        let attributes = parse_attributes("a=\"1\" \u{0105}b=\"2\" c\u{00e0}=\"\u{00e0}\"");
        assert_eq!(attributes[0], ("a".to_string(), "1".to_string()));
        assert_eq!(attributes[1], ("\u{0105}b".to_string(), "2".to_string()));
        assert_eq!(
            attributes[2],
            ("c\u{00e0}".to_string(), "\u{00e0}".to_string())
        );
    }
}
