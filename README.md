# gql-build

**Build GraphQL operations structurally.**

`gql-build` is a lightweight, composable GraphQL query builder designed to help developers construct queries, mutations, and subscriptions programmatically.

Instead of manually concatenating GraphQL strings, `gql-build` provides a structured API for building nested fields, arguments, filters, variables, and pagination.

## Features

- **Composable architecture** — Build complex GraphQL operations using reusable building blocks.
- **Nested fields** — Construct deeply nested GraphQL selections.
- **Queries, mutations, and subscriptions** — Support for all three operation types.
- **Arguments and filters** — Build arguments and filter expressions programmatically.
- **Variables** — Work with GraphQL variables instead of hardcoding values.
- **Pagination** — Support connection-style pagination.
- **AST-based generation** — Use the GraphQL AST to construct valid GraphQL syntax rather than relying on manual string concatenation.
- **Apollo compatibility** — Designed to work with GraphQL tooling such as Apollo Client.

## Installation

```bash
npm install gql-build
```

Install the GraphQL dependency if it is not already available in your project:

```bash
npm install graphql
```

## Quick Start

```javascript
import { GraphQLQueryBuilder } from "gql-build";

const query = new GraphQLQueryBuilder("query");

query.hasFields(`
  users {
    id
    name
    email
  }
`);

const result = query.build();

console.log(result);
```

The generated operation:

```graphql
query {
  users {
    id
    name
    email
  }
}
```

## Building Queries

Create a query and define its selection fields.

```javascript
const query = new GraphQLQueryBuilder("query");

query.hasFields(`
  user {
    id
    name
    email
  }
`);

const result = query.build();
```

## Arguments

Add arguments to GraphQL fields.

```javascript
const query = new GraphQLQueryBuilder("query");

query.hasFields(`
  user {
    id
    name
  }
`);

query.hasArgument("id", 10);

const result = query.build();
```

## Filters

Build filter expressions programmatically.

```javascript
const query = new GraphQLQueryBuilder("query");

query.hasFields(`
  users {
    id
    name
  }
`);

query.hasFilter("status", "ACTIVE");

const result = query.build();
```

The filter builder also supports operators such as:

- `equals`
- `notEquals`
- `in`
- `notIn`
- `contains`
- `startsWith`
- `endsWith`
- `gt`
- `gte`
- `lt`
- `lte`
- `isNull`

## Variables

Use variables to keep dynamic values separate from the query definition.

```javascript
const query = new GraphQLQueryBuilder("query");

query.hasFields(`
  user {
    id
    name
  }
`);

query.withVariable("userId", "ID!", 10);

const result = query.build();
```

This allows the operation to use GraphQL variables instead of embedding dynamic values directly into the query.

## Mutations

The builder can also construct mutations.

```javascript
const mutation = new GraphQLQueryBuilder("mutation");

mutation.hasFields(`
  createUser {
    id
    name
  }
`);

const result = mutation.build();
```

## Subscriptions

Subscriptions can be constructed using the same builder interface.

```javascript
const subscription = new GraphQLQueryBuilder("subscription");

subscription.hasFields(`
  userUpdated {
    id
    name
  }
`);

const result = subscription.build();
```

## Pagination

Use the pagination functionality to construct connection-style queries.

```javascript
const query = new GraphQLQueryBuilder("query");

query.usePaging();

query.hasFields(`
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
`);

const result = query.build();
```

## Design Philosophy

GraphQL operations can become difficult to manage when they are dynamically generated using string concatenation.

`gql-build` approaches this problem through structured composition.

Its goal is to make GraphQL operations:

- Easier to construct.
- Easier to reuse.
- Easier to maintain.
- More predictable.
- Less dependent on manual string manipulation.

## Compatibility

- JavaScript
- Node.js
- GraphQL ecosystem

## Contributing

Contributions, bug reports, feature requests, and suggestions are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Make your changes.
4. Add or update tests.
5. Submit a pull request.

## License

MIT

---

**gql-build** — Build GraphQL operations structurally.
