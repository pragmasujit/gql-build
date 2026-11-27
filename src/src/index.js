import {
  Kind,
  OperationTypeNode,
  parse,
  print,
} from "graphql";

/**
 * Validate GraphQL names.
 */
function assertName(name, label = "Name") {
  if (
    typeof name !== "string" ||
    !/^[_A-Za-z][_0-9A-Za-z]*$/.test(name)
  ) {
    throw new TypeError(`${label} must be a valid GraphQL name.`);
  }
}

/**
 * Explicit GraphQL variable reference.
 *
 * Example:
 *   variable("userId")
 */
export function variable(name) {
  assertName(name, "Variable name");

  return {
    __gqlBuildVariable: true,
    name,
  };
}

function isVariable(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    value.__gqlBuildVariable === true
  );
}

/**
 * Convert JavaScript values into GraphQL AST value nodes.
 */
function valueToAST(value) {
  if (isVariable(value)) {
    return {
      kind: Kind.VARIABLE,
      name: {
        kind: Kind.NAME,
        value: value.name,
      },
    };
  }

  if (value === null) {
    return { kind: Kind.NULL };
  }

  if (typeof value === "string") {
    return {
      kind: Kind.STRING,
      value,
    };
  }

  if (typeof value === "boolean") {
    return {
      kind: Kind.BOOLEAN,
      value,
    };
  }

  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new TypeError("GraphQL numbers must be finite.");
    }

    if (Number.isInteger(value)) {
      return {
        kind: Kind.INT,
        value: String(value),
      };
    }

    return {
      kind: Kind.FLOAT,
      value: String(value),
    };
  }

  if (Array.isArray(value)) {
    return {
      kind: Kind.LIST,
      values: value.map(valueToAST),
    };
  }

  if (typeof value === "object") {
    const fields = Object.entries(value).map(([key, fieldValue]) => {
      assertName(key, "Object field name");

      if (fieldValue === undefined) {
        throw new TypeError(
          `Undefined is not a valid GraphQL input value: ${key}`
        );
      }

      return {
        kind: Kind.OBJECT_FIELD,
        name: {
          kind: Kind.NAME,
          value: key,
        },
        value: valueToAST(fieldValue),
      };
    });

    return {
      kind: Kind.OBJECT,
      fields,
    };
  }

  throw new TypeError(
    `Unsupported GraphQL input value: ${typeof value}`
  );
}

function argumentNode(name, value) {
  assertName(name, "Argument name");

  return {
    kind: Kind.ARGUMENT,
    name: {
      kind: Kind.NAME,
      value: name,
    },
    value: valueToAST(value),
  };
}

/**
 * Recursive branch node.
 *
 * Represents a nested GraphQL input object.
 */
export class BranchNode {
  constructor(name) {
    assertName(name);

    this.name = name;
    this.children = [];
  }

  add(node) {
    if (!(node instanceof BranchNode) && !(node instanceof LeafNode)) {
      throw new TypeError(
        "BranchNode accepts only BranchNode or LeafNode instances."
      );
    }

    this.children.push(node);
    return this;
  }

  toAST() {
    return {
      kind: Kind.OBJECT_FIELD,
      name: {
        kind: Kind.NAME,
        value: this.name,
      },
      value: {
        kind: Kind.OBJECT,
        fields: this.children.map((child) => child.toAST()),
      },
    };
  }
}

/**
 * Represents a scalar or nested input value.
 */
export class LeafNode {
  constructor(name, value) {
    assertName(name);

    if (value === undefined) {
      throw new TypeError("LeafNode value cannot be undefined.");
    }

    this.name = name;
    this.value = value;
  }

  toAST() {
    return {
      kind: Kind.OBJECT_FIELD,
      name: {
        kind: Kind.NAME,
        value: this.name,
      },
      value: valueToAST(this.value),
    };
  }
}

/**
 * Build a reusable GraphQL input object.
 */
export class ArgumentBuilder {
  constructor() {
    this.nodes = [];
  }

  add(name, value) {
    this.nodes.push(new LeafNode(name, value));
    return this;
  }

  branch(name, callback) {
    const branch = new BranchNode(name);

    if (typeof callback === "function") {
      callback(branch);
    }

    this.nodes.push(branch);
    return this;
  }

  toValue() {
    return Object.fromEntries(
      this.nodes.map((node) => [
        node.name,
        node instanceof BranchNode
          ? node.children.length
            ? nodeToObject(node.children)
            : {}
          : node.value,
      ])
    );
  }
}

function nodeToObject(nodes) {
  return Object.fromEntries(
    nodes.map((node) => [
      node.name,
      node instanceof BranchNode
        ? nodeToObject(node.children)
        : node.value,
    ])
  );
}

/**
 * Filter builder.
 *
 * Operators are intentionally generic. Your GraphQL server's
 * schema determines which operators it accepts.
 */
export class FilterBuilder {
  constructor() {
    this.filters = {};
  }

  set(name, value) {
    assertName(name, "Filter name");

    if (value === undefined) {
      throw new TypeError("Filter value cannot be undefined.");
    }

    this.filters[name] = value;
    return this;
  }

  equals(name, value) {
    return this.set(name, { eq: value });
  }

  notEquals(name, value) {
    return this.set(name, { neq: value });
  }

  in(name, values) {
    if (!Array.isArray(values)) {
      throw new TypeError("The 'in' operator expects an array.");
    }

    return this.set(name, { in: values });
  }

  notIn(name, values) {
    if (!Array.isArray(values)) {
      throw new TypeError("The 'notIn' operator expects an array.");
    }

    return this.set(name, { notIn: values });
  }

  contains(name, value) {
    return this.set(name, { contains: value });
  }

  startsWith(name, value) {
    return this.set(name, { startsWith: value });
  }

  endsWith(name, value) {
    return this.set(name, { endsWith: value });
  }

  gt(name, value) {
    return this.set(name, { gt: value });
  }

  gte(name, value) {
    return this.set(name, { gte: value });
  }

  lt(name, value) {
    return this.set(name, { lt: value });
  }

  lte(name, value) {
    return this.set(name, { lte: value });
  }

  isNull(name, value = true) {
    return this.set(name, { isNull: value });
  }

  toObject() {
    return { ...this.filters };
  }
}

/**
 * Main gql-build API.
 *
 * Builds GraphQL DocumentNode objects using the GraphQL AST.
 */
export class gqlBuild {
  constructor(operation = "query", operationName) {
    const validOperations = [
      "query",
      "mutation",
      "subscription",
    ];

    if (!validOperations.includes(operation)) {
      throw new TypeError(
        `Unsupported operation "${operation}". Expected query, mutation, or subscription.`
      );
    }

    if (operationName !== undefined) {
      assertName(operationName, "Operation name");
    }

    this.operation = operation;
    this.operationName = operationName;

    this.selections = [];
    this.variables = new Map();
    this.fieldArguments = new Map();
    this.fieldFilters = new Map();
    this.pagination = new Map();
  }

  /**
   * Parse and add selection fields.
   *
   * Accepts a GraphQL selection string.
   */
  hasFields(fields) {
    if (typeof fields !== "string" || !fields.trim()) {
      throw new TypeError("Fields must be a non-empty GraphQL string.");
    }

    const document = parse(`query __GqlBuildSelection { ${fields} }`);

    const newSelections =
      document.definitions[0].selectionSet.selections;

    this.selections.push(...newSelections);

    return this;
  }

  /**
   * Backward-compatible alias.
   */
  hasNodesFields(fields) {
    return this.hasFields(fields);
  }

  /**
   * Resolve a root field.
   *
   * If fieldName is omitted, exactly one root field must exist.
   */
  #resolveField(fieldName) {
    if (fieldName !== undefined) {
      assertName(fieldName, "Field name");

      const field = this.selections.find(
        (selection) =>
          selection.kind === Kind.FIELD &&
          (selection.alias?.value ?? selection.name.value) === fieldName
      );

      if (!field) {
        throw new Error(`Root field "${fieldName}" was not found.`);
      }

      return fieldName;
    }

    const rootFields = this.selections.filter(
      (selection) => selection.kind === Kind.FIELD
    );

    if (rootFields.length !== 1) {
      throw new Error(
        "Specify fieldName when the selection contains zero or multiple root fields."
      );
    }

    return rootFields[0].alias?.value ?? rootFields[0].name.value;
  }

  /**
   * Add or replace an argument on a root field.
   */
  hasArgument(name, value, fieldName) {
    assertName(name, "Argument name");

    if (value === undefined) {
      throw new TypeError("Argument value cannot be undefined.");
    }

    const target = this.#resolveField(fieldName);

    if (!this.fieldArguments.has(target)) {
      this.fieldArguments.set(target, new Map());
    }

    this.fieldArguments.get(target).set(name, value);

    return this;
  }

  /**
   * Add a nested object argument.
   */
  hasArgumentBranch(name, callback, fieldName) {
    const builder = new ArgumentBuilder();

    if (typeof callback !== "function") {
      throw new TypeError("Argument branch requires a callback.");
    }

    callback(builder);

    return this.hasArgument(name, builder.toValue(), fieldName);
  }

  /**
   * Add a simple filter to the root field's `where` argument.
   */
  hasFilter(name, value, fieldName) {
    assertName(name, "Filter name");

    if (value === undefined) {
      throw new TypeError("Filter value cannot be undefined.");
    }

    const target = this.#resolveField(fieldName);

    if (!this.fieldFilters.has(target)) {
      this.fieldFilters.set(target, {});
    }

    this.fieldFilters.get(target)[name] = value;

    return this;
  }

  /**
   * Add a boolean filter.
   */
  hasBooleanFilter(name, value, fieldName) {
    if (typeof value !== "boolean") {
      throw new TypeError("Boolean filter value must be a boolean.");
    }

    return this.hasFilter(name, value, fieldName);
  }

  /**
   * Add a string filter.
   */
  hasStringFilter(name, value, fieldName) {
    if (typeof value !== "string") {
      throw new TypeError("String filter value must be a string.");
    }

    return this.hasFilter(name, value, fieldName);
  }

  /**
   * Apply a FilterBuilder to a root field.
   */
  withFilters(callback, fieldName) {
    if (typeof callback !== "function") {
      throw new TypeError("withFilters requires a callback.");
    }

    const builder = new FilterBuilder();
    callback(builder);

    const target = this.#resolveField(fieldName);

    this.fieldFilters.set(target, {
      ...(this.fieldFilters.get(target) ?? {}),
      ...builder.toObject(),
    });

    return this;
  }

  /**
   * Register a GraphQL variable.
   *
   * Example:
   *   withVariable("userId", "ID!", 10)
   */
  withVariable(name, type, defaultValue) {
    assertName(name, "Variable name");

    if (typeof type !== "string" || !type.trim()) {
      throw new TypeError("Variable type must be a GraphQL type string.");
    }

    const parsed = parse(
      `query __GqlBuildVariable($${name}: ${type}) { __typename }`
    );

    const definition =
      parsed.definitions[0].variableDefinitions[0];

    if (
      defaultValue !== undefined &&
      isVariable(defaultValue)
    ) {
      throw new TypeError(
        "A GraphQL variable cannot be used as another variable's default value."
      );
    }

    this.variables.set(name, {
      ...definition,
      defaultValue:
        defaultValue === undefined
          ? undefined
          : valueToAST(defaultValue),
    });

    return this;
  }

  /**
   * Add connection-style pagination arguments.
   *
   * This adds `first` and `after` arguments.
   * You remain responsible for selecting edges and pageInfo.
   */
  usePaging({
    first = 20,
    after = null,
    fieldName,
  } = {}) {
    if (!Number.isInteger(first) || first < 0) {
      throw new TypeError("Pagination 'first' must be a non-negative integer.");
    }

    const target = this.#resolveField(fieldName);

    this.pagination.set(target, {
      first,
      after,
    });

    return this;
  }

  /**
   * Build a GraphQL DocumentNode.
   */
  build() {
    if (this.selections.length === 0) {
      throw new Error("At least one selection field is required.");
    }

    const selections = this.selections.map((selection) => {
      if (selection.kind !== Kind.FIELD) {
        return selection;
      }

      const fieldName = selection.alias?.value ?? selection.name.value;

      const argumentsMap = new Map(
        (selection.arguments ?? []).map((argument) => [
          argument.name.value,
          argument.value,
        ])
      );

      const customArguments =
        this.fieldArguments.get(fieldName) ?? new Map();

      for (const [name, value] of customArguments) {
        argumentsMap.set(name, valueToAST(value));
      }

      const filters = this.fieldFilters.get(fieldName);

      if (filters && Object.keys(filters).length > 0) {
        argumentsMap.set("where", valueToAST(filters));
      }

      const paging = this.pagination.get(fieldName);

      if (paging) {
        argumentsMap.set("first", valueToAST(paging.first));
        argumentsMap.set("after", valueToAST(paging.after));
      }

      const args = [...argumentsMap.entries()].map(([name, value]) => ({
        kind: Kind.ARGUMENT,
        name: {
          kind: Kind.NAME,
          value: name,
        },
        value,
      }));

      return {
        ...selection,
        arguments: args,
      };
    });

    const variableDefinitions = [...this.variables.values()];

    const operationDefinition = {
      kind: Kind.OPERATION_DEFINITION,
      operation: this.operation,
      name: this.operationName
        ? {
            kind: Kind.NAME,
            value: this.operationName,
          }
        : undefined,
      variableDefinitions,
      directives: [],
      selectionSet: {
        kind: Kind.SELECTION_SET,
        selections,
      },
    };

    const document = {
      kind: Kind.DOCUMENT,
      definitions: [operationDefinition],
    };

    // Validate the final generated document's GraphQL syntax.
    parse(print(document));

    return document;
  }

  /**
   * Return the generated GraphQL source string.
   */
  buildString() {
    return print(this.build());
  }

  /**
   * Alias for buildString().
   */
  toString() {
    return this.buildString();
  }
}

export default gqlBuild;