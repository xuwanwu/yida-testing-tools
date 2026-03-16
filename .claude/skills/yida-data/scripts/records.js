#!/usr/bin/env node
"use strict";

const fs = require("fs");

const { loadProjectContext } = require("../../shared/yida-runtime");
const tokenRuntime = require("../../shared/token-runtime");

function readOptionValue(argv, index, optionName) {
  const value = argv[index + 1];
  if (!value || value.startsWith("--")) {
    throw new Error(`${optionName} 缺少参数值`);
  }
  return value;
}

function readJsonInput(value, label) {
  if (!value) {
    throw new Error(`${label} 不能为空`);
  }

  let raw = value;
  if (value.startsWith("@")) {
    raw = fs.readFileSync(value.slice(1), "utf-8");
  } else if (fs.existsSync(value) && fs.statSync(value).isFile()) {
    raw = fs.readFileSync(value, "utf-8");
  }

  try {
    return JSON.parse(raw);
  } catch (error) {
    throw new Error(`${label} 不是合法 JSON: ${error.message}`);
  }
}

function parseInteger(value, label, fallback) {
  if (value === undefined || value === null || value === "") {
    return fallback;
  }
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${label} 必须是正整数`);
  }
  return parsed;
}

function normalizeBooleanText(value, label) {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  const normalized = String(value).trim().toLowerCase();
  if (["true", "1", "yes", "y"].includes(normalized)) {
    return true;
  }
  if (["false", "0", "no", "n"].includes(normalized)) {
    return false;
  }
  throw new Error(`${label} 必须是 true/false`);
}

function applyCommonOption(options, arg, argv, index) {
  switch (arg) {
    case "--app-key":
      options.appKey = readOptionValue(argv, index, "--app-key");
      return 1;
    case "--app-secret":
      options.appSecret = readOptionValue(argv, index, "--app-secret");
      return 1;
    case "--corp-id":
      options.corpId = readOptionValue(argv, index, "--corp-id");
      return 1;
    case "--agent-id":
      options.agentId = readOptionValue(argv, index, "--agent-id");
      return 1;
    case "--system-token":
      options.systemToken = readOptionValue(argv, index, "--system-token");
      return 1;
    case "--user-id":
      options.userId = readOptionValue(argv, index, "--user-id");
      return 1;
    case "--token-url":
      options.tokenUrl = readOptionValue(argv, index, "--token-url");
      return 1;
    case "--api-base-url":
      options.apiBaseUrl = readOptionValue(argv, index, "--api-base-url");
      return 1;
    case "--language":
      options.language = readOptionValue(argv, index, "--language");
      return 1;
    case "--force-refresh":
      options.forceRefresh = true;
      return 0;
    case "--use-alias":
      options.useAlias = true;
      return 0;
    default:
      return null;
  }
}

function parseArgs(argv = process.argv.slice(2)) {
  if (argv.length === 0) {
    throw new Error("缺少命令，支持 create/get/list/update/upsert/delete");
  }
  if (argv[0] === "--help" || argv[0] === "-h") {
    return {
      command: "help",
      help: true,
    };
  }

  const command = argv[0];
  const options = {
    command,
    forceRefresh: false,
    useAlias: false,
  };

  let cursor = 1;
  switch (command) {
    case "create":
      options.appType = argv[cursor++];
      options.formUuid = argv[cursor++];
      options.formData = readJsonInput(argv[cursor++], "formData");
      break;
    case "upsert":
      options.appType = argv[cursor++];
      options.formUuid = argv[cursor++];
      options.formData = readJsonInput(argv[cursor++], "formData");
      break;
    case "get":
      options.formInstanceId = argv[cursor++];
      break;
    case "list":
      options.appType = argv[cursor++];
      options.formUuid = argv[cursor++];
      options.page = 1;
      options.pageSize = 20;
      break;
    case "update":
      options.appType = argv[cursor++];
      options.formUuid = argv[cursor++];
      options.formInstanceId = argv[cursor++];
      options.updateFormData = readJsonInput(argv[cursor++], "updateFormData");
      break;
    case "delete":
      options.formInstanceId = argv[cursor++];
      break;
    default:
      throw new Error(`未知命令: ${command}`);
  }

  while (cursor < argv.length) {
    const arg = argv[cursor];
    const consumed = applyCommonOption(options, arg, argv, cursor);
    if (consumed !== null) {
      cursor += consumed + 1;
      continue;
    }

    switch (arg) {
      case "--search-condition":
        options.searchCondition = readJsonInput(readOptionValue(argv, cursor, "--search-condition"), "searchCondition");
        cursor += 2;
        break;
      case "--filters":
        options.filters = readJsonInput(readOptionValue(argv, cursor, "--filters"), "filters");
        cursor += 2;
        break;
      case "--page":
        options.page = parseInteger(readOptionValue(argv, cursor, "--page"), "--page", 1);
        cursor += 2;
        break;
      case "--page-size":
        options.pageSize = parseInteger(readOptionValue(argv, cursor, "--page-size"), "--page-size", 20);
        cursor += 2;
        break;
      case "--sort":
        options.sort = readJsonInput(readOptionValue(argv, cursor, "--sort"), "sort");
        cursor += 2;
        break;
      case "--originator-id":
        options.originatorId = readOptionValue(argv, cursor, "--originator-id");
        cursor += 2;
        break;
      case "--app-type":
        options.appType = readOptionValue(argv, cursor, "--app-type");
        cursor += 2;
        break;
      case "--form-uuid":
        options.formUuid = readOptionValue(argv, cursor, "--form-uuid");
        cursor += 2;
        break;
      case "--asynchronous-execution":
        options.asynchronousExecution = normalizeBooleanText(
          readOptionValue(argv, cursor, "--asynchronous-execution"),
          "--asynchronous-execution"
        );
        cursor += 2;
        break;
      case "--execute-expression":
        options.executeExpression = normalizeBooleanText(
          readOptionValue(argv, cursor, "--execute-expression"),
          "--execute-expression"
        );
        cursor += 2;
        break;
      case "--use-latest-version":
        options.useLatestVersion = true;
        cursor += 1;
        break;
      case "--help":
      case "-h":
        options.help = true;
        cursor += 1;
        break;
      default:
        throw new Error(`未知参数: ${arg}`);
    }
  }

  return options;
}

function printHelp() {
  console.error("用法:");
  console.error("  node records.js create <appType> <formUuid> '<json>'");
  console.error("  node records.js get <formInstanceId> --app-type <appType> --form-uuid <formUuid>");
  console.error("  node records.js list <appType> <formUuid> [--filters '<json>'] [--page 1] [--page-size 20]");
  console.error("  node records.js update <appType> <formUuid> <formInstanceId> '<json>'");
  console.error("  node records.js upsert <appType> <formUuid> '<json>' --search-condition '<json>'");
  console.error("  node records.js delete <formInstanceId> --app-type <appType> --form-uuid <formUuid>");
}

async function callServerApi(context, requestSpec, options) {
  const auth = await tokenRuntime.getServerRuntimeContext(context, {
    overrides: options,
    forceRefresh: options.forceRefresh,
    requestJson: options.requestJson,
    now: options.now,
    validation: {
      requireSystemToken: true,
      requireUserId: true,
    },
  });
  const resolvedSpec = typeof requestSpec === "function" ? requestSpec(auth) : requestSpec;
  const sendJson = options.requestJson || tokenRuntime.requestJson;
  const response = await sendJson({
    url: tokenRuntime.buildApiUrl(auth.apiBaseUrl, resolvedSpec.pathname, resolvedSpec.query),
    method: resolvedSpec.method,
    body: resolvedSpec.body,
    headers: tokenRuntime.buildAccessTokenHeaders(auth.accessToken),
  });
  return { auth, response };
}

function normalizeRecord(record, fallbackFormUuid = null) {
  return {
    formInstanceId: record.formInstanceId || record.result || null,
    formUuid: record.formUuid || fallbackFormUuid,
    formData: record.formData || {},
    createdTimeGMT: record.createdTimeGMT || null,
    modifiedTimeGMT: record.modifiedTimeGMT || null,
    creatorUserId: record.creatorUserId || null,
    raw: record,
  };
}

async function runRecordsCommand(options, runtimeOptions = {}) {
  const context = runtimeOptions.context || loadProjectContext(__dirname);
  const executionOptions = { ...options, ...runtimeOptions };

  switch (options.command) {
    case "create": {
      const { response } = await callServerApi(context, (auth) => ({
        pathname: "/v2.0/yida/forms/instances",
        method: "POST",
        body: {
          appType: options.appType,
          formUuid: options.formUuid,
          formDataJson: JSON.stringify(options.formData),
          systemToken: auth.systemToken,
          userId: auth.userId,
          ...(options.language ? { language: options.language } : {}),
          ...(options.useAlias ? { useAlias: true } : {}),
        },
      }), executionOptions);

      return {
        success: true,
        operation: "create",
        appType: options.appType,
        formUuid: options.formUuid,
        formInstanceId: response.result || null,
        raw: response,
      };
    }
    case "upsert": {
      if (!options.searchCondition) {
        throw new Error("upsert 需要 --search-condition");
      }

      const { response } = await callServerApi(context, (auth) => ({
        pathname: "/v2.0/yida/forms/instances/insertOrUpdate",
        method: "POST",
        body: {
          appType: options.appType,
          formUuid: options.formUuid,
          formDataJson: JSON.stringify(options.formData),
          searchCondition: JSON.stringify(options.searchCondition),
          systemToken: auth.systemToken,
          userId: auth.userId,
          ...(options.useAlias ? { useAlias: true } : {}),
        },
      }), executionOptions);

      const formInstanceIds = Array.isArray(response.result)
        ? response.result
        : (response.result ? [response.result] : []);

      return {
        success: true,
        operation: "upsert",
        appType: options.appType,
        formUuid: options.formUuid,
        formInstanceIds,
        raw: response,
      };
    }
    case "get": {
      if (!options.formInstanceId) {
        throw new Error("get 需要 formInstanceId");
      }

      const { response } = await callServerApi(context, (auth) => ({
        pathname: `/v2.0/yida/forms/instances/${options.formInstanceId}`,
        method: "GET",
        query: {
          appType: options.appType,
          formUuid: options.formUuid,
          systemToken: auth.systemToken,
          userId: auth.userId,
          ...(options.language ? { language: options.language } : {}),
          ...(options.useAlias ? { useAlias: true } : {}),
        },
      }), executionOptions);

      return {
        success: true,
        operation: "get",
        record: normalizeRecord(response, options.formUuid),
      };
    }
    case "list": {
      const { response } = await callServerApi(context, (auth) => ({
        pathname: "/v2.0/yida/forms/instances/search",
        method: "POST",
        body: {
          appType: options.appType,
          formUuid: options.formUuid,
          currentPage: options.page || 1,
          pageSize: options.pageSize || 20,
          systemToken: auth.systemToken,
          userId: auth.userId,
          ...(options.filters ? { searchFieldJson: JSON.stringify(options.filters) } : {}),
          ...(options.sort ? { dynamicOrder: JSON.stringify(options.sort) } : {}),
          ...(options.originatorId ? { originatorId: options.originatorId } : {}),
          ...(options.language ? { language: options.language } : {}),
          ...(options.useAlias ? { useAlias: true } : {}),
        },
      }), executionOptions);

      const items = Array.isArray(response.data)
        ? response.data.map((item) => normalizeRecord(item, options.formUuid))
        : [];

      return {
        success: true,
        operation: "list",
        appType: options.appType,
        formUuid: options.formUuid,
        currentPage: response.currentPage || options.page || 1,
        totalCount: response.totalCount || items.length,
        items,
        raw: response,
      };
    }
    case "update": {
      const { response } = await callServerApi(context, (auth) => ({
        pathname: "/v2.0/yida/forms/instances",
        method: "PUT",
        body: {
          appType: options.appType,
          formUuid: options.formUuid,
          formInstanceId: options.formInstanceId,
          updateFormDataJson: JSON.stringify(options.updateFormData),
          systemToken: auth.systemToken,
          userId: auth.userId,
          ...(options.language ? { language: options.language } : {}),
          ...(options.useAlias ? { useAlias: true } : {}),
          ...(options.useLatestVersion ? { useLatestVersion: true } : {}),
        },
      }), executionOptions);

      return {
        success: true,
        operation: "update",
        appType: options.appType,
        formUuid: options.formUuid,
        formInstanceId: options.formInstanceId,
        updatedKeys: Object.keys(options.updateFormData || {}),
        raw: response,
      };
    }
    case "delete": {
      if (!options.formInstanceId) {
        throw new Error("delete 需要 formInstanceId");
      }
      if (!options.appType || !options.formUuid) {
        throw new Error("delete 需要通过 --app-type 和 --form-uuid 指定目标表单");
      }

      const { response } = await callServerApi(context, (auth) => ({
        pathname: "/v1.0/yida/forms/instances/batchRemove",
        method: "POST",
        body: {
          appType: options.appType,
          formUuid: options.formUuid,
          formInstanceIdList: [options.formInstanceId],
          systemToken: auth.systemToken,
          userId: auth.userId,
          ...(options.asynchronousExecution !== undefined
            ? { asynchronousExecution: options.asynchronousExecution }
            : {}),
          ...(options.executeExpression !== undefined
            ? { executeExpression: options.executeExpression }
            : {}),
        },
      }), executionOptions);

      return {
        success: true,
        operation: "delete",
        appType: options.appType,
        formUuid: options.formUuid,
        formInstanceId: options.formInstanceId,
        deleted: true,
        raw: response,
      };
    }
    default:
      throw new Error(`未知命令: ${options.command}`);
  }
}

async function main(argv = process.argv.slice(2)) {
  try {
    const options = parseArgs(argv);
    if (options.help || options.command === "help") {
      printHelp();
      return 0;
    }

    const result = await runRecordsCommand(options);
    console.log(JSON.stringify(result));
    return 0;
  } catch (error) {
    console.error(`❌ ${error.message}`);
    return 1;
  }
}

if (require.main === module) {
  main().then((exitCode) => {
    process.exit(exitCode);
  });
}

module.exports = {
  main,
  parseArgs,
  runRecordsCommand,
};
