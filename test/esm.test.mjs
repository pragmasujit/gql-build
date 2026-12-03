import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parse, print } from "graphql";

import defaultBuilder, {
  gqlBuild,
  GraphQLQueryBuilder,
  FilterBuilder,
  ArgumentBuilder,
  BranchNode,
  LeafNode,
  variable,
  enumValue,
} from "gql-build";

describe("gql-build ESM exports", () => {
  it("resolves named and default ESM exports cleanly", () => {
    assert.equal(defaultBuilder, gqlBuild);
    assert.equal(GraphQLQueryBuilder, gqlBuild);
    assert.equal(typeof FilterBuilder, "function");
    assert.equal(typeof ArgumentBuilder, "function");
    assert.equal(typeof BranchNode, "function");
    assert.equal(typeof LeafNode, "function");
    assert.equal(typeof variable, "function");
    assert.equal(typeof enumValue, "function");
  });

  it("builds a query via ESM import", () => {
    const query = new GraphQLQueryBuilder("query")
      .hasFields(`
        user {
          id
          name
        }
      `)
      .withVariable("userId", "ID!")
      .hasArgument("id", variable("userId"));

    assert.equal(
      query.buildString(),
      print(parse("query ($userId: ID!) { user(id: $userId) { id name } }"))
    );
  });
});
