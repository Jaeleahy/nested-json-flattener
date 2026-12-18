# Fastest Nested JSON Flattener to Dotted CSV

![make.fun](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)
![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/Jaeleahy/nested-json-flattener/rank.svg)
![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/Jaeleahy/nested-json-flattener/reward.svg)

Entry for the make.fun bounty
[Fastest Nested JSON Flattener to Dotted CSV](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce).

Flattens a JSON array of nested objects into a deterministic CSV
table in pure Node (standard library only, no network): nested plain
objects become '.'-joined columns (`a.b.c`), arrays stay as compact
JSON strings, null/missing fields are empty strings, column names
are sorted lexicographically, input row order is preserved, and
fields containing commas, quotes or newlines are quoted per
RFC 4180.

## Run

```sh
node main.ts < sample.txt
```

In the grading sandbox the program reads `/input/<id>.in` and writes
`/output/<id>.out` instead.

## Method

Column paths are interned in a trie keyed by object key, so each
dotted column name is built once per distinct path rather than once
per row, and rows store integer column ids. Traversal is iterative
(explicit stack), so deeply nested objects cannot overflow the call
stack. Duplicate column names spelled two ways (`{"a":{"b":1}}` vs
`{"a.b":2}`) merge into one column, later value in document order
winning.

## License

MIT, see `LICENSE`.
