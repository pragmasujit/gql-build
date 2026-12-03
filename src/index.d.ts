import type { DocumentNode, ObjectFieldNode, OperationTypeNode } from "graphql";

export type OperationType =
  | OperationTypeNode
  | "query"
  | "mutation"
  | "subscription";

export interface GraphQLVariableRef {
  readonly __gqlBuildVariable: true;
  readonly name: string;
}

export interface GraphQLEnumValueRef {
  readonly __gqlBuildEnum: true;
  readonly name: string;
}

export type GraphQLInputPrimitive = string | number | boolean | null;

export type GraphQLInputValue =
  | GraphQLInputPrimitive
  | GraphQLVariableRef
  | GraphQLEnumValueRef
  | ArgumentBuilder
  | FilterBuilder
  | readonly GraphQLInputValue[]
  | { readonly [key: string]: GraphQLInputValue };

export interface PagingOptions {
  first?: number | GraphQLVariableRef;
  after?: GraphQLInputValue;
  fieldName?: string;
}

export declare function variable(name: string): GraphQLVariableRef;

export declare function enumValue(name: string): GraphQLEnumValueRef;

export declare class BranchNode {
  readonly name: string;
  readonly children: Array<BranchNode | LeafNode>;

  constructor(name: string);
  add(node: BranchNode | LeafNode): this;
  add(name: string, value: GraphQLInputValue): this;
  branch(name: string, callback?: (branch: BranchNode) => void): this;
  toAST(): ObjectFieldNode;
}

export declare class LeafNode {
  readonly name: string;
  readonly value: GraphQLInputValue;

  constructor(name: string, value: GraphQLInputValue);
  toAST(): ObjectFieldNode;
}

export declare class ArgumentBuilder {
  readonly nodes: Array<BranchNode | LeafNode>;

  add(name: string, value: GraphQLInputValue): this;
  branch(name: string, callback?: (branch: BranchNode) => void): this;
  toValue(): Record<string, GraphQLInputValue>;
}

export declare class FilterBuilder {
  readonly filters: Record<string, GraphQLInputValue>;

  set(name: string, value: GraphQLInputValue): this;
  equals(name: string, value: GraphQLInputValue): this;
  notEquals(name: string, value: GraphQLInputValue): this;
  in(name: string, values: readonly GraphQLInputValue[]): this;
  notIn(name: string, values: readonly GraphQLInputValue[]): this;
  contains(name: string, value: GraphQLInputValue): this;
  startsWith(name: string, value: GraphQLInputValue): this;
  endsWith(name: string, value: GraphQLInputValue): this;
  gt(name: string, value: GraphQLInputValue): this;
  gte(name: string, value: GraphQLInputValue): this;
  lt(name: string, value: GraphQLInputValue): this;
  lte(name: string, value: GraphQLInputValue): this;
  isNull(name: string, value?: boolean | GraphQLVariableRef): this;
  toObject(): Record<string, GraphQLInputValue>;
}

export declare class gqlBuild {
  readonly operation: OperationTypeNode;
  readonly operationName?: string;

  constructor(operation?: OperationType, operationName?: string);

  hasFields(fields: string): this;

  /**
   * @deprecated Use hasFields() instead.
   */
  hasNodesFields(fields: string): this;

  hasArgument(
    name: string,
    value: GraphQLInputValue,
    fieldName?: string
  ): this;

  hasArgumentBranch(
    name: string,
    callback: (builder: ArgumentBuilder) => void,
    fieldName?: string
  ): this;

  hasFilter(name: string, value: GraphQLInputValue, fieldName?: string): this;

  hasBooleanFilter(name: string, value: boolean, fieldName?: string): this;

  hasStringFilter(name: string, value: string, fieldName?: string): this;

  withFilters(
    callback: (builder: FilterBuilder) => void,
    fieldName?: string
  ): this;

  withVariable(
    name: string,
    type: string,
    defaultValue?: GraphQLInputValue
  ): this;

  usePaging(options?: PagingOptions): this;

  build(): DocumentNode;

  buildString(): string;

  toString(): string;
}

export { gqlBuild as GraphQLQueryBuilder };

export default gqlBuild;
