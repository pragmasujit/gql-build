"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const {
  Kind,
  OperationTypeNode,
  buildSchema,
  executeSync,
  parse,
  print,
  validate,
} = require("graphql");

const pkg = require("gql-build");
const {
  gqlBuild,
  GraphQLQueryBuilder,
  FilterBuilder,
  ArgumentBuilder,
  BranchNode,
  LeafNode,
  variable,
  enumValue,
} = pkg;

describe("gql-build CommonJS exports", () => {
  it("exposes expected named and default exports", () => {
    assert.equal(typeof gqlBuild, "function");
    assert.equal(GraphQLQueryBuilder, gqlBuild);
    assert.equal(pkg.default, gqlBuild);
    assert.equal(typeof FilterBuilder, "function");
    assert.equal(typeof ArgumentBuilder, "function");
    assert.equal(typeof BranchNode, "function");
    assert.equal(typeof LeafNode, "function");
    assert.equal(typeof variable, "function");
    assert.equal(typeof enumValue, "function");
  });
});

describe("operations and selection sets", () => {
  it("builds a basic query DocumentNode and formatted string", () => {
    const query = new gqlBuild("query");
    query.hasFields(`
      users {
        id
        name
        email
      }
    `);

    const doc = query.build();
    assert.equal(doc.kind, Kind.DOCUMENT);
    assert.equal(doc.definitions.length, 1);
    assert.equal(doc.definitions[0].operation, OperationTypeNode.QUERY);

    const printed = query.buildString();
    assert.equal(
      printed,
      print(parse("query { users { id name email } }"))
    );
    assert.equal(query.toString(), printed);
  });

  it("supports named operations, mutations, and subscriptions", () => {
    const mutation = new GraphQLQueryBuilder("mutation", "CreateUser")
      .hasFields("createUser { id name }")
      .hasArgument("input", { name: "Ada" });

    assert.equal(
      mutation.buildString(),
      print(
        parse('mutation CreateUser { createUser(input: { name: "Ada" }) { id name } }')
      )
    );

    const subscription = new gqlBuild(
      OperationTypeNode.SUBSCRIPTION,
      "OnUserUpdated"
    ).hasFields("userUpdated { id name }");

    assert.equal(
      subscription.buildString(),
      print(parse("subscription OnUserUpdated { userUpdated { id name } }"))
    );
  });

  it("supports backward-compatible hasNodesFields alias", () => {
    const query = new gqlBuild("query").hasNodesFields("users { id }");
    assert.equal(query.buildString(), print(parse("query { users { id } }")));
  });

  it("targets specific root fields and aliases via fieldName", () => {
    const query = new gqlBuild("query")
      .hasFields(`
        activeUsers: users { id name }
        archivedUsers: users { id }
      `)
      .hasFilter("status", enumValue("ACTIVE"), "activeUsers")
      .usePaging({ first: 10, after: "cursor-1", fieldName: "activeUsers" })
      .hasFilter("status", enumValue("ARCHIVED"), "archivedUsers");

    const expected = print(
      parse(`
        query {
          activeUsers: users(where: { status: ACTIVE }, first: 10, after: "cursor-1") {
            id
            name
          }
          archivedUsers: users(where: { status: ARCHIVED }) {
            id
          }
        }
      `)
    );

    assert.equal(query.buildString(), expected);
  });

  it("keeps build() pure across repeated calls", () => {
    const query = new gqlBuild("query")
      .hasFields("user { id }")
      .hasArgument("id", 1);

    const firstDoc = query.build();
    const secondDoc = query.build();

    assert.notEqual(firstDoc, secondDoc);
    assert.equal(print(firstDoc), print(secondDoc));
  });

  it("rejects invalid operations, names, empty fields, and injected definitions", () => {
    assert.throws(() => new gqlBuild("invalid"), TypeError);
    assert.throws(() => new gqlBuild("query", "123bad"), TypeError);
    assert.throws(() => new gqlBuild("query").build(), Error);
    assert.throws(() => new gqlBuild("query").hasFields(""), TypeError);
    assert.throws(() => new gqlBuild("query").hasFields("   "), TypeError);
    assert.throws(
      () => new gqlBuild("query").hasFields("users { id } } mutation evil { x"),
      TypeError
    );
  });
});

describe("arguments, branches, variables, and enums", () => {
  it("converts primitives, lists, objects, enums, and variables", () => {
    const query = new gqlBuild("query", "SearchUsers")
      .hasFields("users { id }")
      .withVariable("limit", "Int!", 10)
      .withVariable("cursor", "String")
      .hasArgument("limit", variable("limit"))
      .hasArgument("order", enumValue("DESC"))
      .hasArgument("score", 3.5)
      .hasArgument("enabled", true)
      .hasArgument("deletedAt", null)
      .hasArgument("tags", ["admin", "staff"]);

    const expected = print(
      parse(`
        query SearchUsers($limit: Int! = 10, $cursor: String) {
          users(
            limit: $limit
            order: DESC
            score: 3.5
            enabled: true
            deletedAt: null
            tags: ["admin", "staff"]
          ) {
            id
          }
        }
      `)
    );

    assert.equal(query.buildString(), expected);
  });

  it("supports hasArgumentBranch with both BranchNode/LeafNode and helper methods", () => {
    const query = new gqlBuild("mutation")
      .hasFields("updateUser { id }")
      .hasArgumentBranch("input", (builder) => {
        builder
          .add("name", "Grace")
          .branch("profile", (branch) => {
            branch
              .add("role", enumValue("ADMIN"))
              .add(new LeafNode("verified", true))
              .branch("address", (addr) => {
                addr.add("city", "Kathmandu");
              });
          });
      });

    const expected = print(
      parse(`
        mutation {
          updateUser(
            input: {
              name: "Grace"
              profile: {
                role: ADMIN
                verified: true
                address: { city: "Kathmandu" }
              }
            }
          ) {
            id
          }
        }
      `)
    );

    assert.equal(query.buildString(), expected);
  });

  it("accepts ArgumentBuilder and FilterBuilder directly as argument values", () => {
    const input = new ArgumentBuilder()
      .add("name", "Linus")
      .branch("meta", (b) => b.add("tier", 2));
    const filter = new FilterBuilder().equals("active", true);

    const query = new gqlBuild("query")
      .hasFields("users { id }")
      .hasArgument("input", input)
      .hasArgument("where", filter);

    const expected = print(
      parse(`
        query {
          users(
            input: { name: "Linus", meta: { tier: 2 } }
            where: { active: { eq: true } }
          ) {
            id
          }
        }
      `)
    );

    assert.equal(query.buildString(), expected);
  });

  it("allows DAG shared object references while rejecting circular references and invalid values", () => {
    const shared = { tag: "core" };
    const query = new gqlBuild("query")
      .hasFields("items { id }")
      .hasArgument("pair", { first: shared, second: shared });

    assert.equal(
      query.buildString(),
      print(
        parse('query { items(pair: { first: { tag: "core" }, second: { tag: "core" } }) { id } }')
      )
    );

    const circular = {};
    circular.self = circular;
    assert.throws(
      () =>
        new gqlBuild("query")
          .hasFields("items { id }")
          .hasArgument("bad", circular)
          .build(),
      TypeError
    );

    assert.throws(
      () =>
        new gqlBuild("query")
          .hasFields("items { id }")
          .hasArgument("date", new Date())
          .build(),
      TypeError
    );

    const sparse = [1];
    sparse.length = 3;
    assert.throws(
      () =>
        new gqlBuild("query")
          .hasFields("items { id }")
          .hasArgument("list", sparse)
          .build(),
      TypeError
    );

    assert.throws(
      () => new gqlBuild("query").hasFields("items { id }").hasArgument("x", Infinity).build(),
      TypeError
    );
  });

  it("rejects variable injection or variable default values", () => {
    assert.throws(
      () => new gqlBuild("query").withVariable("x", "Int = 5"),
      Error
    );
    assert.throws(
      () => new gqlBuild("query").withVariable("x", "String) { evil"),
      Error
    );
    assert.throws(
      () => new gqlBuild("query").withVariable("x", "Int", variable("other")),
      TypeError
    );
  });
});

describe("filters and pagination", () => {
  it("supports all FilterBuilder operators and merges multiple operators on one field", () => {
    const query = new gqlBuild("query")
      .hasFields("users { id }")
      .withFilters((f) => {
        f.equals("status", "ACTIVE")
          .notEquals("role", "GUEST")
          .in("tier", [1, 2])
          .notIn("country", ["XX"])
          .contains("bio", "graphql")
          .startsWith("username", "su")
          .endsWith("email", ".com")
          .gt("score", 10)
          .gte("age", 18)
          .lte("age", 65)
          .lt("warnings", 3)
          .isNull("deletedAt", true);
      });

    const expected = print(
      parse(`
        query {
          users(
            where: {
              status: { eq: "ACTIVE" }
              role: { neq: "GUEST" }
              tier: { in: [1, 2] }
              country: { notIn: ["XX"] }
              bio: { contains: "graphql" }
              username: { startsWith: "su" }
              email: { endsWith: ".com" }
              score: { gt: 10 }
              age: { gte: 18, lte: 65 }
              warnings: { lt: 3 }
              deletedAt: { isNull: true }
            }
          ) {
            id
          }
        }
      `)
    );

    assert.equal(query.buildString(), expected);
  });

  it("does not mutate caller objects or allow __proto__ pollution in FilterBuilder", () => {
    const raw = { gte: 18 };
    const builder = new FilterBuilder().set("age", raw).lte("age", 30);
    assert.deepEqual(raw, { gte: 18 });
    assert.deepEqual(builder.toObject(), { age: { gte: 18, lte: 30 } });

    const safe = new FilterBuilder().equals("__proto__", "safe").toObject();
    assert.equal(Object.getPrototypeOf(safe), Object.prototype);
    assert.deepEqual(Object.getOwnPropertyDescriptor(safe, "__proto__")?.value, {
      eq: "safe",
    });
  });

  it("merges operator objects across chained withFilters calls and overrides inline args", () => {
    const query = new gqlBuild("query")
      .hasFields("users(limit: 5) { id }")
      .hasArgument("limit", 10)
      .withFilters((f) => f.gte("age", 18))
      .withFilters((f) => f.lte("age", 65));

    assert.equal(
      query.buildString(),
      print(
        parse("query { users(limit: 10, where: { age: { gte: 18, lte: 65 } }) { id } }")
      )
    );
  });

  it("supports boolean and string filter helpers with strict checks", () => {
    const query = new gqlBuild("query")
      .hasFields("users { id }")
      .hasBooleanFilter("isActive", true)
      .hasStringFilter("org", "acme");

    assert.equal(
      query.buildString(),
      print(parse('query { users(where: { isActive: true, org: "acme" }) { id } }'))
    );

    assert.throws(
      () => new gqlBuild("query").hasFields("users { id }").hasBooleanFilter("a", "true"),
      TypeError
    );
    assert.throws(
      () => new gqlBuild("query").hasFields("users { id }").hasStringFilter("a", 123),
      TypeError
    );
  });

  it("supports pagination with defaults, custom values, and variables", () => {
    const defaultPaged = new gqlBuild("query")
      .hasFields("users { edges { node { id } } pageInfo { hasNextPage endCursor } }")
      .usePaging();

    assert.equal(
      defaultPaged.buildString(),
      print(
        parse(
          "query { users(first: 20, after: null) { edges { node { id } } pageInfo { hasNextPage endCursor } } }"
        )
      )
    );

    const varPaged = new gqlBuild("query", "PagedUsers")
      .hasFields("users { edges { node { id } } }")
      .withVariable("first", "Int!", 10)
      .withVariable("after", "String")
      .usePaging({ first: variable("first"), after: variable("after") });

    assert.equal(
      varPaged.buildString(),
      print(
        parse(
          "query PagedUsers($first: Int! = 10, $after: String) { users(first: $first, after: $after) { edges { node { id } } } }"
        )
      )
    );

    assert.throws(() => new gqlBuild("query").usePaging(), Error);
    assert.throws(
      () => new gqlBuild("query").hasFields("users { id }").usePaging({ first: -1 }),
      TypeError
    );
    assert.throws(
      () => new gqlBuild("query").hasFields("users { id }").usePaging(null),
      TypeError
    );
  });
});

describe("GraphQL schema validation and execution", () => {
  it("produces a DocumentNode that validates and executes against a real GraphQL schema", () => {
    const schema = buildSchema(`
      enum Status {
        ACTIVE
        INACTIVE
      }

      input StringFilter {
        eq: String
      }

      input UserWhereInput {
        status: StringFilter
      }

      type User {
        id: ID!
        name: String!
        status: Status!
      }

      type Query {
        users(where: UserWhereInput, first: Int, after: String): [User!]!
      }
    `);

    const rootValue = {
      users: ({ where, first }) => {
        const all = [
          { id: "1", name: "Ada", status: "ACTIVE" },
          { id: "2", name: "Bob", status: "INACTIVE" },
        ];
        const filtered = where?.status?.eq
          ? all.filter((u) => u.status === where.status.eq)
          : all;
        return typeof first === "number" ? filtered.slice(0, first) : filtered;
      },
    };

    const document = new gqlBuild("query", "GetActiveUsers")
      .hasFields("users { id name status }")
      .withVariable("status", "String!", "ACTIVE")
      .withFilters((f) => f.equals("status", variable("status")))
      .usePaging({ first: 5 })
      .build();

    const validationErrors = validate(schema, document);
    assert.deepEqual(validationErrors, []);

    const result = executeSync({
      schema,
      document,
      rootValue,
      variableValues: { status: "ACTIVE" },
    });

    assert.equal(result.errors, undefined);
    assert.deepEqual(JSON.parse(JSON.stringify(result.data)), {
      users: [{ id: "1", name: "Ada", status: "ACTIVE" }],
    });
  });
});
