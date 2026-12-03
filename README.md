# gql-build

**Build GraphQL operations structurally.**

`gql-build` is a lightweight, composable GraphQL query builder designed to help developers construct queries, mutations, and subscriptions programmatically using the GraphQL AST (`graphql`).

Instead of manually concatenating GraphQL strings, `gql-build` provides a fluent API for building selection sets, nested input arguments, filters, variables, enum literals, and connection-style pagination — and outputs either a `DocumentNode` AST (`build()`) or a formatted GraphQL string (`buildString()` / `toString()`).

## Features

- **AST-based generation** — Builds valid `DocumentNode` ASTs using `graphql` rather than fragile string concatenation.
- **Queries, mutations, and subscriptions** — Supports all GraphQL operation types, including optional operation names.
- **Arguments & nested inputs** — Pass scalars, arrays, plain objects, `enumValue()`, `variable()`, or build nested structures with `hasArgumentBranch` / `ArgumentBuilder`.
- **Filters** — Supports direct `where` filters (`hasFilter`, `hasBooleanFilter`, `hasStringFilter`) and operator-based filters (`withFilters` / `FilterBuilder`).
- **Variables** — Declare typed GraphQL variables with `withVariable()` and reference them cleanly with `variable()`.
- **Pagination** — Connection-style `first` and `after` pagination arguments via `usePaging()`.
- **Multi-root & alias support** — Target specific root fields or aliases using `fieldName`.
- **Dual ESM + CommonJS & TypeScript** — Works with `import` and `require`, with bundled `.d.ts` / `.d.mts` declarations.
- **Apollo & graphql-js compatible** — `build()` returns a standard GraphQL `DocumentNode` accepted directly by Apollo Client, `graphql-js`, `urql`, and other GraphQL tooling.

## Installation

```bash
npm install gql-build
```

Requires **Node.js `>= 18`**. `graphql` (`^16.11.0`) is declared as a dependency and installed automatically.

Both ESM and CommonJS imports are supported, and `GraphQLQueryBuilder` is exported as an alias for `gqlBuild`:

```javascript
// ESM
import gqlBuild, { GraphQLQueryBuilder, variable, enumValue } from "gql-build";

// CommonJS
const { gqlBuild, GraphQLQueryBuilder, variable, enumValue } = require("gql-build");
```

## Quick Start

```javascript
import { gqlBuild } from "gql-build";

const query = new gqlBuild("query");

query.hasFields(`
  users {
    id
    name
    email
  }
`);

// Formatted GraphQL string:
console.log(query.buildString());

// Or get the GraphQL DocumentNode AST (for Apollo Client, execute, validate, etc.):
const documentNode = query.build();
```

Generated GraphQL:

```graphql
{
  users {
    id
    name
    email
  }
}
```

> **Note:** `build()` returns a GraphQL `DocumentNode` AST object. Use `buildString()` (or `toString()`) when you want the formatted GraphQL query string.

## Building Named Operations

Pass an optional operation name as the second constructor argument:

```javascript
import { gqlBuild } from "gql-build";

const query = new gqlBuild("query", "GetUser").hasFields(`
  user {
    id
    name
    email
  }
`);

console.log(query.buildString());
```

Generated GraphQL:

```graphql
query GetUser {
  user {
    id
    name
    email
  }
}
```

## Arguments & Enums

Add selection fields first with `hasFields()`, then attach arguments to the root field. Use `enumValue()` when passing an unquoted GraphQL enum literal.

```javascript
import { gqlBuild, enumValue } from "gql-build";

const query = new gqlBuild("query")
  .hasFields(`
    users {
      id
      name
    }
  `)
  .hasArgument("limit", 10)
  .hasArgument("order", enumValue("ASC"));

console.log(query.buildString());
```

Generated GraphQL:

```graphql
{
  users(limit: 10, order: ASC) {
    id
    name
  }
}
```

### Nested Object Arguments (`hasArgumentBranch` & `ArgumentBuilder`)

Construct nested input objects cleanly with `hasArgumentBranch`:

```javascript
import { gqlBuild, enumValue } from "gql-build";

const mutation = new gqlBuild("mutation", "UpdateProfile")
  .hasFields(`
    updateUser {
      id
      name
    }
  `)
  .hasArgumentBranch("input", (args) => {
    args.add("name", "Ada Lovelace").branch("preferences", (prefs) => {
      prefs.add("theme", enumValue("DARK")).add("notifications", true);
    });
  });

console.log(mutation.buildString());
```

Generated GraphQL:

```graphql
mutation UpdateProfile {
  updateUser(
    input: {name: "Ada Lovelace", preferences: {theme: DARK, notifications: true}}
  ) {
    id
    name
  }
}
```

## Filters

Add `where` filters either directly with `hasFilter()` / `hasBooleanFilter()` / `hasStringFilter()`, or with `withFilters()` using `FilterBuilder`:

```javascript
import { gqlBuild } from "gql-build";

const query = new gqlBuild("query")
  .hasFields(`
    users {
      id
      name
    }
  `)
  .withFilters((f) => {
    f.equals("status", "ACTIVE")
      .gte("age", 18)
      .lte("age", 65)
      .in("role", ["ADMIN", "EDITOR"]);
  });

console.log(query.buildString());
```

Generated GraphQL:

```graphql
{
  users(
    where: {status: {eq: "ACTIVE"}, age: {gte: 18, lte: 65}, role: {in: ["ADMIN", "EDITOR"]}}
  ) {
    id
    name
  }
}
```

`FilterBuilder` supports:

- `set(name, value)`
- `equals(name, value)` → `{ eq: value }`
- `notEquals(name, value)` → `{ neq: value }`
- `in(name, values)` → `{ in: values }`
- `notIn(name, values)` → `{ notIn: values }`
- `contains(name, value)` → `{ contains: value }`
- `startsWith(name, value)` → `{ startsWith: value }`
- `endsWith(name, value)` → `{ endsWith: value }`
- `gt(name, value)` → `{ gt: value }`
- `gte(name, value)` → `{ gte: value }`
- `lt(name, value)` → `{ lt: value }`
- `lte(name, value)` → `{ lte: value }`
- `isNull(name, value = true)` → `{ isNull: value }`

Chaining multiple operator calls on the same field name (such as `.gte("age", 18).lte("age", 65)`) merges their operators into a single filter object. Note that your GraphQL server's schema determines which filter input fields and operators it accepts.

## Variables

Declare variables with `withVariable(name, type, defaultValue?)` and reference them in arguments, filters, or pagination using `variable(name)`:

```javascript
import { gqlBuild, variable } from "gql-build";

const query = new gqlBuild("query", "GetUserById")
  .hasFields(`
    user {
      id
      name
    }
  `)
  .withVariable("userId", "ID!")
  .hasArgument("id", variable("userId"));

console.log(query.buildString());
```

Generated GraphQL:

```graphql
query GetUserById($userId: ID!) {
  user(id: $userId) {
    id
    name
  }
}
```

## Mutations & Subscriptions

Construct mutations and subscriptions with the same builder API:

```javascript
import { gqlBuild, variable } from "gql-build";

const mutation = new gqlBuild("mutation", "CreateUser")
  .hasFields(`
    createUser {
      id
      name
    }
  `)
  .withVariable("input", "CreateUserInput!")
  .hasArgument("input", variable("input"));

const subscription = new gqlBuild("subscription", "OnUserUpdated")
  .hasFields(`
    userUpdated {
      id
      name
    }
  `);
```

## Pagination

Add selection fields first with `hasFields()`, then call `usePaging()` to attach connection-style `first` and `after` arguments:

```javascript
import { gqlBuild, variable } from "gql-build";

const query = new gqlBuild("query", "ListUsers")
  .hasFields(`
    users {
      edges {
        node {
          id
          name
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  `)
  .withVariable("first", "Int", 20)
  .withVariable("after", "String")
  .usePaging({
    first: variable("first"),
    after: variable("after"),
  });

console.log(query.buildString());
```

Calling `query.usePaging()` with no options defaults to `{ first: 20, after: null }`. You remain responsible for selecting `edges` and `pageInfo` inside `hasFields()`.

## Multiple Root Fields & Aliases

When your selection set contains multiple root fields (or aliases), pass `fieldName` as the last parameter (or inside `usePaging({ fieldName })`) to target a specific field:

```javascript
import { gqlBuild, enumValue } from "gql-build";

const query = new gqlBuild("query")
  .hasFields(`
    activeUsers: users { id name }
    archivedUsers: users { id }
  `)
  .hasFilter("status", enumValue("ACTIVE"), "activeUsers")
  .usePaging({ first: 10, fieldName: "activeUsers" })
  .hasFilter("status", enumValue("ARCHIVED"), "archivedUsers");
```

## API Overview

- `new gqlBuild(operation = "query", operationName?)` (aliased as `GraphQLQueryBuilder` and default export)
  - `.hasFields(fields)` — Parses and appends GraphQL selection fields.
  - `.hasArgument(name, value, fieldName?)` — Sets or replaces an argument on a root field.
  - `.hasArgumentBranch(name, callback, fieldName?)` — Builds a nested input object argument with `ArgumentBuilder`.
  - `.hasFilter(name, value, fieldName?)` — Sets a field inside the root field's `where` argument.
  - `.hasBooleanFilter(name, value, fieldName?)` — Strict boolean helper for `hasFilter()`.
  - `.hasStringFilter(name, value, fieldName?)` — Strict string helper for `hasFilter()`.
  - `.withFilters(callback, fieldName?)` — Configures the `where` argument using `FilterBuilder`.
  - `.withVariable(name, type, defaultValue?)` — Registers an operation variable definition.
  - `.usePaging({ first = 20, after = null, fieldName }?)` — Adds `first` and `after` arguments to a root field.
  - `.build()` — Validates and returns a GraphQL `DocumentNode`.
  - `.buildString()` / `.toString()` — Validates and returns the printed GraphQL string.
- Helpers & Supporting Classes: `variable(name)`, `enumValue(name)`, `FilterBuilder`, `ArgumentBuilder`, `BranchNode`, `LeafNode`.

## Contributing

Contributions, bug reports, feature requests, and suggestions are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Make your changes.
4. Add or update tests (`npm test`).
5. Submit a pull request.

## License

[MIT](LICENSE)
