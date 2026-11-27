import { gql } from "@apollo/client";

class BranchNode {









  
  constructor(name) {
    this.name = name;
    this.nodes = [];
  }
  add(node) {
    this.nodes.push(node);
  }
  operate() {
    let operationString = "";
    this.nodes.forEach((x) => {
      operationString = operationString.concat("\n", x.operate());
    });
    return `${this.name}:{${operationString}}`;
  }
}



class LeafNode {
  constructor(name, value) {
    this.name = name;
    this.value = value;
  }
  operate() {
    let string = "";
    if (Array.isArray(this.value)) {
      return `${this.name}: ${arrayToString(this.value)}`;
    }
    if (typeof this.value === "object") {
      return `${this.name}: ${objectToString(this.value)}`;
    }
    if (typeof this.value === "string") {
      return this.value.charAt(0) === "$"
        ? `${this.name}: ${this.value}`
        : `${this.name}: "${this.value}"`;
    }
    string =
      typeof this.value === "number"
        ? `${this.name}: ${this.value}`
        : typeof this.value === "boolean"
        ? `${this.name}: ${this.value}`
        : "";
    return string;
  }
}


function scalarToString(scalar) {
  if (typeof scalar !== typeof "") {
    if (scalar == null) return null;
    return scalar;
  }
  return `"""${scalar}"""`;
}

function arrayToString(array) {
  let filterString = "";
  function operate(x) {
    if (Array.isArray(x)) {
      return `${arrayToString(x)}`;
    }
    if (typeof x === "object") {
      return `${objectToString(x)}`;
    }
    if (typeof x !== "object") {
      return `${scalarToString(x)}`;
    }
  }
  array.forEach((x) => {
    if (filterString.substr(0)) {
      filterString = `${filterString},${operate(x)}`;
    }
    if (!filterString.substr(0)) {
      filterString = `${operate(x)}`;
    }
  });
  filterString = `[${filterString}]`;
  return filterString;
}

function objectToString(object) {
  let filterString = "";
  function operate(x) {
    if (Array.isArray(x[1])) {
      return `${x[0]}:${arrayToString(x[1])}`;
    }
    if (typeof x[1] === "object") {
      return `${x[0]}:${objectToString(x[1])}`;
    }
    if (typeof x[1] !== "object") {
      return `${x[0]}: ${scalarToString(x[1])}`;
    }
  }

  if(!object) return `null`
  Object.entries(object).forEach((x) => {
    if (filterString.substr(0)) {
      filterString = `${filterString},${operate(x)}`;
    }
    if (!filterString.substr(0)) {
      filterString = `${operate(x)}`;
    }
  });
  filterString = `{${filterString}}`;
  return filterString;
}



class Argument {
  constructor() {
    this.nodes = [];
  }
  operate(argument) {
    let operationString = "";
    if (argument) {
      if (argument.forEach) {
        argument.forEach((x) => {
          this.nodes.push(x);
        });
      }
    }
    this.nodes.forEach((x) => {
      let string = x.operate();
      if (typeof string !== "string" ?? string.substr(0)) {
        return;
      }
      operationString = operationString.concat(string, ",");
    });

    if (operationString === "") return "";

    if (operationString.substr(-1) === ",")
      operationString = operationString.slice(0, -1);
    return `${operationString}`;
  }
}

class StringFilterBuilder {
  constructor(filterNode) {
    this.filterNode = filterNode;
  }
  equals(value) {
    this.filterNode.add(new LeafNode("eq", value));
  }
}
class BooleanFilterBuilder {
  constructor(branchNode) {
    this.branchNode = branchNode;
  }
  equals(value) {
    this.branchNode.add(new LeafNode("eq", value));
  }
  in(value) {
    this.branchNode.add(new LeafNode("in", value));
  }
  contains(value) {
    this.branchNode.add(new LeafNode("contains", value));
  }
}
class ArgumentBuilder {
  constructor(branchNode) {
    this.branchNode = branchNode;
  }
  addField(name, value) {
    this.branchNode.add(new LeafNode(name, value));
    return this;
  }
}

class GraphQLQueryBuilder {
  hasPaging = false;
  #fields;
  #filters = [];
  #arguments = [];
  constructor({ name, queryType }) {
    if (!name) {
      throw Error("name cannot be null or undefined");
    } else if (!queryType) {
      throw Error("queryType cannot be null or undefined");
    }
    this.queryType = queryType;
    this.name = name;
    this.params = "";
  }

  /**
   * @deprecated
   */
  hasNodesFields(fields) {
    this.#fields = fields.toString();
    return this;
  }

  hasFields(fields) {
    this.#fields = fields.toString();
    return this;
  }
  hasArgument(name, value) {
    console.log(value,"value")
    if (!name) throw Error("name argument cannot be null or undefined");
    // if(value !== 0){
    //   // if (!value) throw Error("value argument cannot be null or undefined");
    // }
    this.#arguments.push(new LeafNode(name, value));
    return this;
  }
  // hasArgumentBranch(name, config) {
  //   let branchNode = new BranchNode(name);
  //   this.#arguments.push(branchNode);
  //   let argumentBuilder = new ArgumentBuilder(branchNode);
  //   if (config) config(argumentBuilder);
  //   return this;
  // }
  hasFilter(name, value) {
    if (!name) throw Error("name argument cannot be null or undefined");
    if (!value) throw Error("value argument cannot be null or undefined");
    this.#filters.push(new LeafNode(name, value));



    






    return this;
  }
  usePaging() {
    console.log("use paging is called");
    this.hasPaging = true;
    this.#arguments.push(new LeafNode("first", "$first"));
    this.#arguments.push(new LeafNode("after", "$cursor"));
    this.params = "$first:Int,$cursor:String";

    return this;
  }
  hasBooleanFilter(name, config) {
    let filterNode = new BranchNode(name);
    this.#filters.push(filterNode);
    let booleanFilterBuilder = new BooleanFilterBuilder(filterNode);
    if (config) config(booleanFilterBuilder);
    return this;
  }

  hasStringFilter(name, config) {
    let filterNode = new BranchNode(name);
    this.#filters.push(filterNode);
    let stringFilterBuilder = new StringFilterBuilder(filterNode);
    if (config) config(stringFilterBuilder);
    return this;
  }

  buildArguments(args){
    let argument = new Argument();

    return args.length === 0 ? "" : argument.operate(args);

  }

  build() {
    let filterNode;

    if (this.#filters.length !== 0) {
      filterNode = new BranchNode("where");
      this.#filters.forEach((x) => {
        filterNode.add(x);
      });
      // this.#arguments.push(filterNode);
    }

    let argumentString = this.buildArguments(this.#arguments.concat(filterNode??[]))

    let string;

    string = (() => {
      console.log(this.hasPaging, "paging ho hai");
      switch (this.queryType.toLowerCase()) {
        case "query":
          return `
                      query${this.params ? `(${this.params})` : ""}{
                          ${this.name}${
            argumentString ? `(${argumentString ?? ""})` : ""
          }
                          ${
                            this.#fields
                              ? this.hasPaging
                                ? `{
                                    nodes:nodes{
                                        ${this.#fields}
                                    }
                                    pageInfo{
                                        hasNextPage
                                        endCursor
                                    }
                                }
                                `
                                : `{
                                    ${this.#fields}
                                }`
                              : ""
                          }
                    }
            `;
        case "mutation":
          return `
                      mutation{
                          ${this.name}
                          ${argumentString ? `(${argumentString})` : ""}
                          ${
                            !this.#fields
                              ? ""
                              : `                                
                                      {
                                          ${this.#fields}
                                      }
                                  `
                          }
                      }
                  `;
        case "subscription":
          return `
                      subscription{
                          ${this.name}
                          ${argumentString ? `(${argumentString})` : ""}
                          ${
                            !this.#fields
                              ? ""
                              : `                                
                                      {
                                          ${this.#fields}
                                      }
                                  `
                          }
                      }
                  `;
        default:
          throw Error("queryType must be query or mutation");
      }
    })();
    // this.#filters = [];
    // this.#arguments = [];
    console.log(string, "this is the query string");
    return gql(string);
  }
}

export default GraphQLQueryBuilder;