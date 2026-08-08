# licscan

Reads every `package.json` under a directory and prints one JSON line per
manifest with its license field, family, and copyleft flag. Deny entries turn a
copyleft finding into a non-zero exit so a dependency review can gate a build.

## Quick start

```sh
node --experimental-strip-types src/cli.ts . --deny GPL-3.0 --deny AGPL-3.0
```

## Flags

| Flag | Default | Meaning |
| --- | --- | --- |
| `--deny <id>` | none | Repeatable deny entry. `GPL-3.0` also matches `GPL-3.0-only`. |
| `--from-stdin` | off | Read manifest paths as JSON lines instead of walking a directory. |
| `--include-missing` | off | Emit manifests with no license field instead of skipping them. |
| `--quiet` | off | Suppress per-manifest output; keep the exit code. |
| `--summary` | off | Write a one-line count to stderr. |

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | No denied license found. |
| `1` | At least one denied license found. |
| `2` | Bad flag, unreadable input, or no stdin payload. |

## Sample run

```sh
node --experimental-strip-types src/cli.ts fixtures --deny GPL-3.0 --summary
```

```json
{"path":"fixtures/app/package.json","name":"app","version":"1.0.0","license":"MIT","family":"permissive","copyleft":false,"denied":false}
{"path":"fixtures/vendor/package.json","name":"vendor","version":"0.4.2","license":"GPL-3.0-only","family":"gpl","copyleft":true,"denied":true}
```

Summary line on stderr: `scanned 2 manifests, 1 denied`.

## Piping paths in

```sh
find . -name package.json -print | jq -R . | node --experimental-strip-types src/cli.ts --from-stdin --quiet
```

Each input line is either a bare path string or an object with a `path` field.

## Tests

```sh
npm test
```

## License

MIT. See LICENSE.
