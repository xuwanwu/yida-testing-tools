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
    return "true";
  }
  if (["false", "0", "no", "n"].includes(normalized)) {
    return "false";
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
    throw new Error("缺少命令，支持 start/get/list/list-ids/terminate/delete/delete-template");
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
    case "start":
      options.appType = argv[cursor++];
      options.formUuid = argv[cursor++];
      options.formData = readJsonInput(argv[cursor++], "formData");
      break;
    case "get":
      options.processInstanceId = argv[cursor++];
      break;
    case "list":
    case "list-ids":
      options.appType = argv[cursor++];
      options.formUuid = argv[cursor++];
      options.page = 1;
      options.pageSize = 20;
      break;
    case "terminate":
    case "delete":
      options.processInstanceId = argv[cursor++];
      break;
    case "delete-template":
      options.processCode = argv[cursor++];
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
      case "--app-type":
        options.appType = readOptionValue(argv, cursor, "--app-type");
        cursor += 2;
        break;
      case "--form-uuid":
        options.formUuid = readOptionValue(argv, cursor, "--form-uuid");
        cursor += 2;
        break;
      case "--department-id":
        options.departmentId = readOptionValue(argv, cursor, "--department-id");
        cursor += 2;
        break;
      case "--process-code":
        options.processCode = readOptionValue(argv, cursor, "--process-code");
        cursor += 2;
        break;
      case "--process-data":
        options.processData = readJsonInput(readOptionValue(argv, cursor, "--process-data"), "processData");
        cursor += 2;
        break;
      case "--approved-result":
        options.approvedResult = readOptionValue(argv, cursor, "--approved-result");
        cursor += 2;
        break;
      case "--create-from-time":
        options.createFromTimeGMT = readOptionValue(argv, cursor, "--create-from-time");
        cursor += 2;
        break;
      case "--create-to-time":
        options.createToTimeGMT = readOptionValue(argv, cursor, "--create-to-time");
        cursor += 2;
        break;
      case "--instance-status":
        options.instanceStatus = readOptionValue(argv, cursor, "--instance-status");
        cursor += 2;
        break;
      case "--modified-from-time":
        options.modifiedFromTimeGMT = readOptionValue(argv, cursor, "--modified-from-time");
        cursor += 2;
        break;
      case "--modified-to-time":
        options.modifiedToTimeGMT = readOptionValue(argv, cursor, "--modified-to-time");
        cursor += 2;
        break;
      case "--originator-id":
        options.originatorId = readOptionValue(argv, cursor, "--originator-id");
        cursor += 2;
        break;
      case "--search-fields":
        options.searchFields = readJsonInput(readOptionValue(argv, cursor, "--search-fields"), "searchFields");
        cursor += 2;
        break;
      case "--order-config":
        options.orderConfig = readJsonInput(readOptionValue(argv, cursor, "--order-config"), "orderConfig");
        cursor += 2;
        break;
      case "--task-id":
        options.taskId = readOptionValue(argv, cursor, "--task-id");
        cursor += 2;
        break;
      case "--operating-user-id":
        options.operatingUserId = readOptionValue(argv, cursor, "--operating-user-id");
        cursor += 2;
        break;
      case "--remark":
        options.remark = readOptionValue(argv, cursor, "--remark");
        cursor += 2;
        break;
      case "--is-system":
        options.isSystem = normalizeBooleanText(readOptionValue(argv, cursor, "--is-system"), "--is-system");
        cursor += 2;
        break;
      case "--clean-running-task":
        options.cleanRunningTask = normalizeBooleanText(
          readOptionValue(argv, cursor, "--clean-running-task"),
          "--clean-running-task"
        );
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
  console.error("  node process.js start <appType> <formUuid> '<json>'");
  console.error("  node process.js get <processInstanceId> --app-type <appType> --form-uuid <formUuid>");
  console.error("  node process.js list <appType> <formUuid> [--page 1] [--page-size 20]");
  console.error("  node process.js list-ids <appType> <formUuid> [--page 1] [--page-size 20]");
  console.error("  node process.js terminate <processInstanceId> [--operating-user-id <id>] [--remark <text>]");
  console.error("  node process.js delete <processInstanceId>");
  console.error("  node process.js delete-template <processCode> [--clean-running-task true|false]");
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

async function callWorkflowProcessApi(context, requestSpec, options, validation = {}) {
  const auth = await tokenRuntime.getServerRuntimeContext(context, {
    overrides: options,
    forceRefresh: options.forceRefresh,
    requestJson: options.requestJson,
    now: options.now,
    validation,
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

function normalizePerson(person) {
  if (!person || typeof person !== "object") {
    return null;
  }
  return {
    userId: person.userId || null,
    deptName: person.deptName || null,
    email: person.email || null,
    name: person.name || null,
    raw: person,
  };
}

function normalizePeople(value) {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.map((item) => normalizePerson(item)).filter(Boolean);
}

function normalizeProcessInstance(instance, fallbackFormUuid = null) {
  return {
    processInstanceId: instance.processInstanceId || null,
    formUuid: instance.formUuid || fallbackFormUuid,
    title: instance.title || null,
    processCode: instance.processCode || null,
    instanceStatus: instance.instanceStatus || null,
    approvedResult: instance.approvedResult || null,
    createTimeGMT: instance.createTimeGMT || null,
    modifiedTimeGMT: instance.modifiedTimeGMT || null,
    version: instance.version || null,
    data: instance.data || {},
    originator: normalizePerson(instance.originator),
    actionExecutor: normalizePeople(instance.actionExecutor),
    raw: instance,
  };
}

function buildProcessSearchBody(auth, options, includeOrderConfig) {
  return {
    appType: options.appType,
    formUuid: options.formUuid,
    systemToken: auth.systemToken,
    userId: auth.userId,
    ...(options.approvedResult ? { approvedResult: options.approvedResult } : {}),
    ...(options.createFromTimeGMT ? { createFromTimeGMT: options.createFromTimeGMT } : {}),
    ...(options.createToTimeGMT ? { createToTimeGMT: options.createToTimeGMT } : {}),
    ...(options.instanceStatus ? { instanceStatus: options.instanceStatus } : {}),
    ...(options.language ? { language: options.language } : {}),
    ...(options.modifiedFromTimeGMT ? { modifiedFromTimeGMT: options.modifiedFromTimeGMT } : {}),
    ...(options.modifiedToTimeGMT ? { modifiedToTimeGMT: options.modifiedToTimeGMT } : {}),
    ...(options.originatorId ? { originatorId: options.originatorId } : {}),
    ...(options.searchFields ? { searchFieldJson: JSON.stringify(options.searchFields) } : {}),
    ...(options.taskId ? { taskId: options.taskId } : {}),
    ...(options.useAlias ? { useAlias: true } : {}),
    ...(includeOrderConfig && options.orderConfig ? { orderConfigJson: JSON.stringify(options.orderConfig) } : {}),
  };
}

function pickRequiredUserId(value, fallback, label) {
  const resolved = (typeof value === "string" && value.trim())
    ? value.trim()
    : (typeof fallback === "string" && fallback.trim() ? fallback.trim() : "");
  if (!resolved) {
    throw new Error(`${label} 不能为空`);
  }
  return resolved;
}

async function runProcessCommand(options, runtimeOptions = {}) {
  const context = runtimeOptions.context || loadProjectContext(__dirname);
  const executionOptions = { ...options, ...runtimeOptions };

  switch (options.command) {
    case "start": {
      const { response } = await callServerApi(context, (auth) => ({
        pathname: "/v2.0/yida/processes/instances/start",
        method: "POST",
        body: {
          appType: options.appType,
          formUuid: options.formUuid,
          formDataJson: JSON.stringify(options.formData),
          systemToken: auth.systemToken,
          userId: auth.userId,
          ...(options.departmentId ? { departmentId: options.departmentId } : {}),
          ...(options.language ? { language: options.language } : {}),
          ...(options.processCode ? { processCode: options.processCode } : {}),
          ...(options.processData ? { processData: JSON.stringify(options.processData) } : {}),
          ...(options.useAlias ? { useAlias: true } : {}),
        },
      }), executionOptions);

      return {
        success: true,
        operation: "start",
        appType: options.appType,
        formUuid: options.formUuid,
        processInstanceId: response.result || null,
        raw: response,
      };
    }
    case "get": {
      if (!options.appType || !options.formUuid) {
        throw new Error("get 需要通过 --app-type 和 --form-uuid 指定目标表单");
      }

      const { response } = await callServerApi(context, (auth) => ({
        pathname: `/v2.0/yida/processes/instancesInfos/${options.processInstanceId}`,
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
        instance: normalizeProcessInstance(response, options.formUuid),
      };
    }
    case "list-ids": {
      const { response } = await callServerApi(context, (auth) => ({
        pathname: "/v2.0/yida/processes/instanceIds",
        method: "POST",
        query: {
          pageNumber: options.page || 1,
          pageSize: options.pageSize || 20,
        },
        body: buildProcessSearchBody(auth, options, false),
      }), executionOptions);

      const items = Array.isArray(response.data)
        ? response.data.map((item) => item || null).filter(Boolean)
        : [];

      return {
        success: true,
        operation: "list-ids",
        appType: options.appType,
        formUuid: options.formUuid,
        pageNumber: response.pageNumber || options.page || 1,
        totalCount: response.totalCount || items.length,
        items,
        raw: response,
      };
    }
    case "list": {
      const { response } = await callServerApi(context, (auth) => ({
        pathname: "/v2.0/yida/processes/instances",
        method: "POST",
        query: {
          pageNumber: options.page || 1,
          pageSize: options.pageSize || 20,
        },
        body: buildProcessSearchBody(auth, options, true),
      }), executionOptions);

      const items = Array.isArray(response.data)
        ? response.data.map((item) => normalizeProcessInstance(item, options.formUuid))
        : [];

      return {
        success: true,
        operation: "list",
        appType: options.appType,
        formUuid: options.formUuid,
        pageNumber: response.pageNumber || options.page || 1,
        totalCount: response.totalCount || items.length,
        items,
        raw: response,
      };
    }
    case "terminate":
      {
        const { auth, response } = await callWorkflowProcessApi(context, (runtimeAuth) => ({
          pathname: "/v1.0/workflow/processInstances/terminate",
          method: "POST",
          body: {
            processInstanceId: options.processInstanceId,
            operatingUserId: pickRequiredUserId(options.operatingUserId, runtimeAuth.userId, "operatingUserId"),
            ...(options.remark ? { remark: options.remark } : {}),
            ...(options.isSystem !== undefined ? { isSystem: options.isSystem === "true" } : {}),
          },
        }), executionOptions);

        return {
          success: true,
          operation: "terminate",
          processInstanceId: options.processInstanceId,
          operatingUserId: pickRequiredUserId(options.operatingUserId, auth.userId, "operatingUserId"),
          terminated: response.result !== undefined ? Boolean(response.result) : true,
          raw: response,
        };
      }
    case "delete":
      return {
        success: false,
        unsupported: true,
        operation: "delete",
        processInstanceId: options.processInstanceId || null,
        message: "截至 2026-03-14，当前公开官方 workflow_1.0 与 yida_2.0 SDK 中仍未定位到稳定可用的删除流程实例接口；如需删除流程模板，请改用 delete-template。",
      };
    case "delete-template": {
      if (!options.processCode) {
        throw new Error("delete-template 需要 processCode");
      }

      const { response } = await callWorkflowProcessApi(context, {
        pathname: "/v1.0/workflow/processCentres/schemas",
        method: "DELETE",
        query: {
          processCode: options.processCode,
          ...(options.cleanRunningTask !== undefined ? { cleanRunningTask: options.cleanRunningTask } : {}),
        },
      }, executionOptions);

      return {
        success: true,
        operation: "delete-template",
        processCode: options.processCode,
        cleanRunningTask: options.cleanRunningTask === "true",
        deleted: response.result !== undefined ? Boolean(response.result) : true,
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

    const result = await runProcessCommand(options);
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
  runProcessCommand,
};
