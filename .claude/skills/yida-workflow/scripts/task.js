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

function readTextInput(value, label) {
  if (!value) {
    throw new Error(`${label} 不能为空`);
  }

  if (value.startsWith("@")) {
    return fs.readFileSync(value.slice(1), "utf-8").trim();
  }

  if (fs.existsSync(value) && fs.statSync(value).isFile()) {
    return fs.readFileSync(value, "utf-8").trim();
  }

  return value;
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

function parseNonNegativeInteger(value, label, fallback) {
  if (value === undefined || value === null || value === "") {
    return fallback;
  }
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(`${label} 必须是非负整数`);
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
    case "--system-token":
    case "--token":
      options.systemToken = readOptionValue(argv, index, arg);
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
    case "--force-refresh":
      options.forceRefresh = true;
      return 0;
    default:
      return null;
  }
}

function parseArgs(argv = process.argv.slice(2)) {
  if (argv.length === 0) {
    throw new Error("缺少命令，支持 create/list/update/cancel/todo/approve/reject/redirect/comment");
  }
  if (argv[0] === "--help" || argv[0] === "-h") {
    return {
      command: "help",
      help: true,
      page: 1,
      pageSize: 20,
      maxResults: 20,
      nextToken: 0,
    };
  }

  const command = argv[0];
  const options = {
    command,
    forceRefresh: false,
    page: 1,
    pageSize: 20,
    maxResults: 20,
    nextToken: 0,
  };

  let cursor = 1;
  switch (command) {
    case "create":
      options.agentType = argv[cursor++];
      options.agentUserId = argv[cursor++];
      options.principalUserId = argv[cursor++];
      break;
    case "list":
      break;
    case "update":
      options.agentUuid = argv[cursor++];
      options.agentUserId = argv[cursor++];
      break;
    case "cancel":
      options.agentUuid = argv[cursor++];
      break;
    case "todo":
      options.actionerUserId = argv[cursor++];
      break;
    case "approve":
    case "reject":
      options.processInstanceId = argv[cursor++];
      options.taskId = parseInteger(argv[cursor++], "taskId");
      break;
    case "redirect":
      options.taskId = parseInteger(argv[cursor++], "taskId");
      options.toUserId = argv[cursor++];
      break;
    case "comment":
      options.processInstanceId = argv[cursor++];
      options.commentText = argv[cursor++];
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
      case "--agent-category":
        options.agentCategory = readOptionValue(argv, cursor, "--agent-category");
        cursor += 2;
        break;
      case "--agent-range-type":
        options.agentRangeType = readOptionValue(argv, cursor, "--agent-range-type");
        cursor += 2;
        break;
      case "--agent-range-value":
        options.agentRangeValue = readTextInput(readOptionValue(argv, cursor, "--agent-range-value"), "agentRangeValue");
        cursor += 2;
        break;
      case "--actioner-user-id":
        options.actionerUserId = readOptionValue(argv, cursor, "--actioner-user-id");
        cursor += 2;
        break;
      case "--manager-user-id":
        options.managerUserId = readOptionValue(argv, cursor, "--manager-user-id");
        cursor += 2;
        break;
      case "--agent-type":
        options.agentType = readOptionValue(argv, cursor, "--agent-type");
        cursor += 2;
        break;
      case "--agent-uuid":
        options.agentUuid = readOptionValue(argv, cursor, "--agent-uuid");
        cursor += 2;
        break;
      case "--operate-user-id":
        options.operateUserId = readOptionValue(argv, cursor, "--operate-user-id");
        cursor += 2;
        break;
      case "--comment-user-id":
        options.commentUserId = readOptionValue(argv, cursor, "--comment-user-id");
        cursor += 2;
        break;
      case "--principal-user-id":
        options.principalUserId = readOptionValue(argv, cursor, "--principal-user-id");
        cursor += 2;
        break;
      case "--to-user-id":
        options.toUserId = readOptionValue(argv, cursor, "--to-user-id");
        cursor += 2;
        break;
      case "--need-notice-principal":
        options.needNoticePrincipal = readOptionValue(argv, cursor, "--need-notice-principal");
        cursor += 2;
        break;
      case "--start-timestamp":
        options.startTimestamp = readOptionValue(argv, cursor, "--start-timestamp");
        cursor += 2;
        break;
      case "--end-timestamp":
        options.endTimestamp = readOptionValue(argv, cursor, "--end-timestamp");
        cursor += 2;
        break;
      case "--keywords":
        options.keywords = readOptionValue(argv, cursor, "--keywords");
        cursor += 2;
        break;
      case "--status":
        options.status = readOptionValue(argv, cursor, "--status");
        cursor += 2;
        break;
      case "--remark":
        options.remark = readOptionValue(argv, cursor, "--remark");
        cursor += 2;
        break;
      case "--action-name":
        options.actionName = readOptionValue(argv, cursor, "--action-name");
        cursor += 2;
        break;
      case "--max-results":
        options.maxResults = parseInteger(readOptionValue(argv, cursor, "--max-results"), "--max-results", 20);
        cursor += 2;
        break;
      case "--next-token":
        options.nextToken = parseNonNegativeInteger(readOptionValue(argv, cursor, "--next-token"), "--next-token", 0);
        cursor += 2;
        break;
      case "--result":
        options.result = readOptionValue(argv, cursor, "--result");
        cursor += 2;
        break;
      case "--task-id":
        options.taskId = parseInteger(readOptionValue(argv, cursor, "--task-id"), "--task-id");
        cursor += 2;
        break;
      case "--is-system":
        options.isSystem = normalizeBooleanText(readOptionValue(argv, cursor, "--is-system"), "--is-system");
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
  console.error("  node task.js create <agentType> <agentUserId> <principalUserId>");
  console.error("  node task.js list [--page 1] [--page-size 20]");
  console.error("  node task.js update <agentUuid> <agentUserId>");
  console.error("  node task.js cancel <agentUuid>");
  console.error("  node task.js todo <actionerUserId> [--manager-user-id <id>] [--max-results 20] [--next-token 0]");
  console.error("  node task.js approve <processInstanceId> <taskId> [--actioner-user-id <id>] [--remark <text>]");
  console.error("  node task.js reject <processInstanceId> <taskId> [--actioner-user-id <id>] [--remark <text>]");
  console.error("  node task.js redirect <taskId> <toUserId> [--operate-user-id <id>] [--remark <text>]");
  console.error("  node task.js comment <processInstanceId> <text> [--comment-user-id <id>]");
}

async function callAgentTaskApi(context, requestSpec, options) {
  const auth = await tokenRuntime.getServerRuntimeContext(context, {
    overrides: options,
    forceRefresh: options.forceRefresh,
    requestJson: options.requestJson,
    now: options.now,
    validation: {
      requireCorpId: true,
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

async function callWorkflowTaskApi(context, requestSpec, options, validation = {}) {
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

function normalizeAgentTask(item) {
  return {
    agentUuid: item.agentUuid || null,
    agentType: item.agentType || null,
    agentCategory: item.agentCategory || null,
    agentRangeType: item.agentRangeType || null,
    agentRangeValue: item.agentRangeValue || null,
    agentUserId: item.agentUserId || null,
    principalUserId: item.principalUserId || null,
    principalName: item.principalName || null,
    agentName: item.agentName || null,
    status: item.status || null,
    agentCreateGMT: item.agentCreateGMT || null,
    agentStartGMT: item.agentStartGMT || null,
    agentEndGMT: item.agentEndGMT || null,
    creator: item.creator || null,
    creatorName: item.creatorName || null,
    modifier: item.modifier || null,
    needNoticePrincipal: item.needNoticePrincipal || null,
    raw: item,
  };
}

function normalizeWorkflowTodoTask(item) {
  return {
    taskId: item.taskId || null,
    processInstanceId: item.processInstanceId || null,
    processCode: item.processCode || null,
    businessId: item.businessId || null,
    title: item.title || null,
    userId: item.userId || null,
    createTime: item.createTime || null,
    canRedirect: typeof item.canRedirect === "boolean" ? item.canRedirect : null,
    raw: item,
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

async function runTaskCommand(options, runtimeOptions = {}) {
  const context = runtimeOptions.context || loadProjectContext(__dirname);
  const executionOptions = { ...options, ...runtimeOptions };

  switch (options.command) {
    case "create": {
      const { response } = await callAgentTaskApi(context, (auth) => ({
        pathname: "/v2.0/yida/forms/resources/agents/insert",
        method: "POST",
        query: {
          agentType: options.agentType,
          agentUserId: options.agentUserId,
          principalUserId: options.principalUserId,
          corpId: auth.corpId,
          token: auth.systemToken,
          userId: auth.userId,
          ...(options.agentCategory ? { agentCategory: options.agentCategory } : {}),
          ...(options.agentRangeType ? { agentRangeType: options.agentRangeType } : {}),
          ...(options.agentRangeValue ? { agentRangeValue: options.agentRangeValue } : {}),
          ...(options.startTimestamp ? { startTimestamp: options.startTimestamp } : {}),
          ...(options.endTimestamp ? { endTimestamp: options.endTimestamp } : {}),
          ...(options.needNoticePrincipal ? { needNoticePrincipal: options.needNoticePrincipal } : {}),
        },
      }), executionOptions);

      return {
        success: true,
        operation: "create",
        agentUuid: response.result || null,
        raw: response,
      };
    }
    case "list": {
      const { response } = await callAgentTaskApi(context, (auth) => ({
        pathname: "/v2.0/yida/forms/resources/agents",
        method: "GET",
        query: {
          corpId: auth.corpId,
          token: auth.systemToken,
          userId: auth.userId,
          pageNumber: options.page || 1,
          pageSize: options.pageSize || 20,
          ...(options.agentUuid ? { agentUuid: options.agentUuid } : {}),
          ...(options.keywords ? { keywords: options.keywords } : {}),
          ...(options.status ? { status: options.status } : {}),
        },
      }), executionOptions);

      const items = Array.isArray(response.values)
        ? response.values.map((item) => normalizeAgentTask(item))
        : [];

      return {
        success: true,
        operation: "list",
        currentPage: response.currentPage || options.page || 1,
        totalCount: response.totalCount || items.length,
        items,
        raw: response,
      };
    }
    case "update": {
      const { response } = await callAgentTaskApi(context, (auth) => ({
        pathname: "/v2.0/yida/forms/resources/agents/update",
        method: "POST",
        query: {
          agentUuid: options.agentUuid,
          agentUserId: options.agentUserId,
          corpId: auth.corpId,
          token: auth.systemToken,
          userId: auth.userId,
          ...(options.agentRangeType ? { agentRangeType: options.agentRangeType } : {}),
          ...(options.agentRangeValue ? { agentRangeValue: options.agentRangeValue } : {}),
          ...(options.startTimestamp ? { startTimestamp: options.startTimestamp } : {}),
          ...(options.endTimestamp ? { endTimestamp: options.endTimestamp } : {}),
          ...(options.needNoticePrincipal ? { needNoticePrincipal: options.needNoticePrincipal } : {}),
        },
      }), executionOptions);

      return {
        success: true,
        operation: "update",
        agentUuid: options.agentUuid,
        updated: response.result !== undefined ? Boolean(response.result) : true,
        raw: response,
      };
    }
    case "cancel": {
      const { response } = await callAgentTaskApi(context, (auth) => ({
        pathname: "/v2.0/yida/forms/resources/agents/cancel",
        method: "POST",
        query: {
          agentUuid: options.agentUuid,
          corpId: auth.corpId,
          token: auth.systemToken,
          userId: auth.userId,
          ...(options.agentType ? { agentType: options.agentType } : {}),
        },
      }), executionOptions);

      return {
        success: true,
        operation: "cancel",
        agentUuid: options.agentUuid,
        canceled: response.result !== undefined ? Boolean(response.result) : true,
        raw: response,
      };
    }
    case "todo": {
      const { auth, response } = await callWorkflowTaskApi(context, (runtimeAuth) => ({
        pathname: "/v1.0/workflow/tasks/todoTasks",
        method: "GET",
        query: {
          actionerUserId: pickRequiredUserId(options.actionerUserId, runtimeAuth.userId, "actionerUserId"),
          managerUserId: pickRequiredUserId(options.managerUserId, options.actionerUserId || runtimeAuth.userId, "managerUserId"),
          maxResults: options.maxResults || 20,
          nextToken: options.nextToken || 0,
        },
      }), executionOptions);

      const payload = response.result && typeof response.result === "object" ? response.result : {};
      const items = Array.isArray(payload.list)
        ? payload.list.map((item) => normalizeWorkflowTodoTask(item))
        : [];

      return {
        success: true,
        operation: "todo",
        actionerUserId: pickRequiredUserId(options.actionerUserId, auth.userId, "actionerUserId"),
        managerUserId: pickRequiredUserId(options.managerUserId, options.actionerUserId || auth.userId, "managerUserId"),
        hasMore: typeof payload.hasMore === "boolean" ? payload.hasMore : false,
        nextToken: options.nextToken || 0,
        items,
        raw: response,
      };
    }
    case "approve":
    case "reject": {
      const resultValue = options.command === "approve" ? "agree" : "refuse";
      const { auth, response } = await callWorkflowTaskApi(context, (runtimeAuth) => ({
        pathname: "/v1.0/workflow/processInstances/execute",
        method: "POST",
        body: {
          actionerUserId: pickRequiredUserId(options.actionerUserId, runtimeAuth.userId, "actionerUserId"),
          processInstanceId: options.processInstanceId,
          remark: options.remark || null,
          result: resultValue,
          taskId: options.taskId,
        },
      }), executionOptions);

      return {
        success: true,
        operation: options.command,
        actionerUserId: pickRequiredUserId(options.actionerUserId, auth.userId, "actionerUserId"),
        processInstanceId: options.processInstanceId,
        taskId: options.taskId,
        result: resultValue,
        executed: response.result !== undefined ? Boolean(response.result) : true,
        raw: response,
      };
    }
    case "redirect": {
      const { auth, response } = await callWorkflowTaskApi(context, (runtimeAuth) => ({
        pathname: "/v1.0/workflow/tasks/redirect",
        method: "POST",
        body: {
          operateUserId: pickRequiredUserId(options.operateUserId, runtimeAuth.userId, "operateUserId"),
          remark: options.remark || null,
          taskId: options.taskId,
          toUserId: options.toUserId,
          ...(options.actionName ? { actionName: options.actionName } : {}),
        },
      }), executionOptions);

      return {
        success: true,
        operation: "redirect",
        operateUserId: pickRequiredUserId(options.operateUserId, auth.userId, "operateUserId"),
        taskId: options.taskId,
        toUserId: options.toUserId,
        redirected: response.result !== undefined ? Boolean(response.result) : true,
        raw: response,
      };
    }
    case "comment": {
      const { auth, response } = await callWorkflowTaskApi(context, (runtimeAuth) => ({
        pathname: "/v1.0/workflow/processInstances/comments",
        method: "POST",
        body: {
          commentUserId: pickRequiredUserId(options.commentUserId, runtimeAuth.userId, "commentUserId"),
          processInstanceId: options.processInstanceId,
          text: options.commentText,
        },
      }), executionOptions);

      return {
        success: true,
        operation: "comment",
        commentUserId: pickRequiredUserId(options.commentUserId, auth.userId, "commentUserId"),
        processInstanceId: options.processInstanceId,
        text: options.commentText,
        commented: response.result !== undefined ? Boolean(response.result) : true,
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

    const result = await runTaskCommand(options);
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
  runTaskCommand,
};
