# @enonic/router

A request router for Enonic XP 8, written in TypeScript and compiled to ES5 for
Nashorn and GraalJS. The package ships its own declarations and uses
`@enonic-types/core` for XP request and response types. It has no runtime
dependencies. No engine switch or Gradle library is required.

## Installation

For a published release, install the package in your XP app.

```sh
npm install --save-dev @enonic/router
```

To test a local build, run `npm ci` and `npm pack` in this repository.
Install the resulting tarball in your XP app.

```sh
npm install --save-dev /path/to/enonic-router-0.1.0.tgz
```

Bundle the module into the server-side controller. With the tsdown setup in
`tutorial-rest`, dev dependencies are bundled automatically. Check that the
output contains no external `require('@enonic/router')` call. XP resolves
its own `/lib/xp/*` modules at runtime.

```ts
import type { Request } from '@enonic-types/core';
import newRouter from '@enonic/router';

const router = newRouter();

router.get('/customers/{customerId}/orders/{orderId}', req => {
    const { customerId, orderId } = req.pathParams;
    return { body: JSON.stringify({ customerId, orderId }), contentType: 'application/json' };
});

export function all(req: Request) {
    return router.dispatch(req);
}
```

Bundled CommonJS code can also use `var router = require('@enonic/router')();`.

## Migrating from lib-router 4.0.1

1. Install the package as above. Change the import from `/lib/router` to
   `@enonic/router`.
2. Remove the Gradle inclusion of `com.enonic.lib:lib-router` and its version
   catalog entry when no other module uses them.
3. Remove the `/lib/router` path mapping from the server tsconfig and uninstall
   `@enonic-types/lib-router`. Import any of `Router`, `RouterRequest`,
   `RouteHandler`, `Filter` and `Pattern` from `@enonic/router`.
4. Check route constraints against the JavaScript regex syntax below. Rebuild
   and exercise the app at its actual mount path.

### Check regex escaping

Both routers accept route strings. `@enonic/router` uses JavaScript `RegExp`.
The old Java matcher consumed an extra level of escaping inside placeholders.
These examples show exactly what to write in a TypeScript or JavaScript file.

| Match | lib-router 4.0.1 | @enonic/router |
| --- | --- | --- |
| Numeric ID | `'/notes/{id:[0-9]+}'` | `'/notes/{id:[0-9]+}'` |
| Numeric ID using shorthand | `'/notes/{id:\\\\d+}'` | `'/notes/{id:\\d+}'` |
| Case-insensitive ASCII path | `'/(?i)notes/{id}'` | `'/[Nn][Oo][Tt][Ee][Ss]/{id}'` |

For numeric IDs, `[0-9]+` avoids escaping in both routers. Check that
`/notes/42` matches and `/notes/abc` returns 404. Review Java-specific flags
such as `(?i)` individually.

### Check TypeScript types

The declarations require TypeScript 5 or later. Literal paths infer parameter
names, so `req.pathParams.id` is a string in a handler for `/{id}`. Pattern
arrays allow missing parameters. Dynamic strings retain the
`string | undefined` lookup type. Inference covers ordinary placeholders and
is conservative for regex groups and alternatives. It does not parse arbitrary
regular expressions.

## Dispatch

- Register handlers with `get`, `post`, `put`, `patch`, `delete`, `head`, `all`
  or `route(method, pattern, handler)`. A pattern can be a string or an array.
  Method comparisons ignore case. The first match wins, including `all` and
  `route('*', ...)`.
- Filters run in registration order. Filters added during dispatch take effect
  on the next dispatch. A filter receives `(req, next)` and can
  return a response directly, forward a request with `next(req)`, or modify
  the returned response.
- Matching uses the entire `rawPath` after removing the literal `contextPath`
  prefix. A missing context is treated as empty. This differs from the legacy
  Java matcher, which can return 404 for a missing context. Parameter values
  stay URL-encoded. The handler receives the original matched request with a
  fresh `pathParams` object.
- If no route handles HEAD, dispatch retries GET with the original HEAD
  request. An unmatched path returns `{ status: 404 }`. A path that only
  matches routes for other methods returns 405 with an `Allow` header.
  lib-router 4.0.1 returns 404 in both cases.

| Pattern | Matches |
| --- | --- |
| `''` | The mount path itself |
| `'/?'` | The mount path with or without a trailing slash |
| `'/notes/{id}'` | One nonempty segment |
| `'/notes/{id:[0-9]{2,4}}'` | Two to four digits |
| `['/static', '/static/{path:.*}']` | The base path or an arbitrary tail, including slashes |

Patterns compile once at registration. Regex metacharacters outside placeholders
are significant. Escape a literal dot as `'\\.'` in a JavaScript string.
Use letters, digits and underscores for parameter names. Numeric-only braces
are reserved for regex quantifiers. Use the ES5 regex subset shared by both
engines. Java-specific syntax such as `\\Q...\\E` needs rewriting. Named
capture groups and lookbehind are rejected. Keep regex patterns in application
code and avoid ambiguous nested repetitions on request paths.

## Development

```sh
npm ci
npm test
XP_DIST=/path/to/unpacked-xp-8-sdk npm run test:engines
npm pack
```

The default suite type-checks the public declarations and exercises the
CommonJS and default imports in Node. The optional SDK check runs the same
routing cases in Nashorn and XP's GraalJS context, using the SDK's bundled
JDK. It was tested with the macOS XP 8.1.4 SDK. It does not start an XP server.

Maintainers can follow the [release guide](https://github.com/enonic/npm-router/blob/master/RELEASING.md)
for first-time npm setup and tag-based releases.

The API and compatibility tests are based on
[Enonic lib-router 4.0.1](https://github.com/enonic/lib-router/tree/v4.0.1).
Licensed under Apache-2.0.
