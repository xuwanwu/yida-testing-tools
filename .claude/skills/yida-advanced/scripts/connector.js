#!/usr/bin/env node
"use strict";

const fs = require("fs");

const { loadProjectContext } = require("../../shared/yida-runtime");
const { runRecordsCommand } = require("../../yida-form-records/scripts/records");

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

function parseArgs(argv = process.argv.slice(2)) {
  if (argv.length === 0 || argv[0] === "--help" || argv[0] === "-h") {
    return { command: "help", help: true };
  }

  const command = argv[0];
  const options = {
    command,
    mode: "create",
  };

  let cursor = 1;
  switch (command) {
    case "capabilities":
      return options;
    case "create":
    case "update":
    case "test":
      options.name = argv[cursor++] || "";
      return options;
    case "preview-sync":
    case "run-sync":
      options.sourceAppType = argv[cursor++];
      options.sourceFormUuid = argv[cursor++];
      options.sourceFormInstanceId = argv[cursor++];
      options.targetAppType = argv[cursor++];
      options.targetFormUuid = argv[cursor++];
      break;
    default:
      throw new Error(`未知命令: ${command}`);
  }

  while (cursor < argv.length) {
    const arg = argv[cursor];
    switch (arg) {
      case "--field-map":
        options.fieldMap = readJsonInput(readOptionValue(argv, cursor, "--field-map"), "fieldMap");
        cursor += 2;
        break;
      case "--target-search-condition":
        options.targetSearchCondition = readJsonInput(
          readOptionValue(argv, cursor, "--target-search-condition"),
          "targetSearchCondition"
        );
        cursor += 2;
        break;
      case "--mode":
        options.mode = readOptionValue(argv, cursor, "--mode");
        cursor += 2;
        break;
      case "--app-key":
      case "--app-secret":
      case "--corp-id":
      case "--agent-id":
      case "--system-token":
      case "--user-id":
      case "--token-url":
      case "--api-base-url":
      case "--language":
        {
          const key = arg.slice(2).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
          options[key] = readOptionValue(argv, cursor, arg);
          cursor += 2;
        }
        break;
      case "--force-refresh":
        options.forceRefresh = true;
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
  console.error("  node connector.js capabilities");
  console.error("  node connector.js preview-sync <sourceAppType> <sourceFormUuid> <sourceFormInstanceId> <targetAppType> <targetFormUuid> --field-map '<json>'");
  console.error("  node connector.js run-sync <sourceAppType> <sourceFormUuid> <sourceFormInstanceId> <targetAppType> <targetFormUuid> --field-map '<json>' [--mode create|upsert]");
  console.error("  node connector.js run-sync ... --target-search-condition '<json>'");
  console.error("  node connector.js create <name>");
  console.error("  node connector.js update <name>");
  console.error("  node connector.js test <name>");
}

function buildCapabilitySummary() {
  return {
    domain: "connector",
    status: "partial",
    supportedOperations: ["preview-sync", "run-sync"],
    browserOnlyOperations: ["designer-config", "designer-trigger", "designer-branching"],
    unsupportedOperations: ["delete"],
    message: "截至 2026-03-14，官方设计器连接器编排仍以浏览器配置为主；当前 skill 已补充 API 级表单到表单同步能力，可执行 preview-sync / run-sync。",
  };
}

function getByPath(root, pathExpression) {
  if (!pathExpression) {
    return undefined;
  }
  const segments = String(pathExpression)
    .split(".")
    .map((segment) => segment.trim())
    .filter(Boolean);
  let current = root;
  for (const segment of segments) {
    if (current === null || current === undefined) {
      return undefined;
    }
    current = current[segment];
  }
  return current;
}

function resolveTemplateValue(template, sourceRecord) {
  if (typeof template === "string") {
    if (template.startsWith("$source.")) {
      return getByPath(sourceRecord.formData || {}, template.slice("$source.".length));
    }
    if (template.startsWith("$record.")) {
      return getByPath(sourceRecord, template.slice("$record.".length));
    }
    return template;
  }

  if (Array.isArray(template)) {
    return template.map((item) => resolveTemplateValue(item, sourceRecord));
  }

  if (template && typeof template === "object") {
    const resolved = {};
    for (const [key, value] of Object.entries(template)) {
      resolved[key] = resolveTemplateValue(value, sourceRecord);
    }
    return resolved;
  }

  return template;
}

function ensureSyncOptions(options) {
  if (!options.sourceAppType || !options.sourceFormUuid || !options.sourceFormInstanceId) {
    throw new Error("缺少源表单参数");
  }
  if (!options.targetAppType || !options.targetFormUuid) {
    throw new Error("缺少目标表单参数");
  }
  if (!options.fieldMap || typeof options.fieldMap !== "object" || Array.isArray(options.fieldMap)) {
    throw new Error("--field-map 必须是 JSON 对象");
  }
  if (!["create", "upsert"].includes(options.mode)) {
    throw new Error("--mode 仅支持 create 或 upsert");
  }
  if (options.mode === "upsert" && (!options.targetSearchCondition || typeof options.targetSearchCondition !== "object")) {
    throw new Error("upsert 模式必须提供 --target-search-condition JSON 对象");
  }
}

function annotateScopeError(error) {
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes("Yida.Form.Read")) {
    return new Error(`${message}；preview-sync 需要先为当前应用开通 Yida.Form.Read。`);
  }
  if (message.includes("Yida.Form.Write")) {
    return new Error(`${message}；run-sync 的 create/upsert 需要先为当前应用开通 Yida.Form.Write。`);
  }
  return error;
}

function buildRecordsRuntimeOptions(context, options, runtimeOptions) {
  return {
    ...options,
    context,
    requestJson: runtimeOptions.requestJson,
    now: runtimeOptions.now,
  };
}

async function fetchSourceRecord(context, options, runtimeOptions, recordsRunner) {
  let result;
  try {
    result = await recordsRunner(
      {
        command: "get",
        formInstanceId: options.sourceFormInstanceId,
        appType: options.sourceAppType,
        formUuid: options.sourceFormUuid,
        ...(options.language ? { language: options.language } : {}),
      },
      buildRecordsRuntimeOptions(context, options, runtimeOptions)
    );
  } catch (error) {
    throw annotateScopeError(error);
  }

  if (!result || !result.success || !result.record) {
    throw new Error("获取源表单记录失败");
  }
  return result.record;
}

async function writeTargetRecord(context, options, runtimeOptions, recordsRunner, resolvedFormData, resolvedSearchCondition) {
  if (options.mode === "upsert") {
    try {
      return await recordsRunner(
        {
          command: "upsert",
          appType: options.targetAppType,
          formUuid: options.targetFormUuid,
          formData: resolvedFormData,
          searchCondition: resolvedSearchCondition,
          ...(options.language ? { language: options.language } : {}),
        },
        buildRecordsRuntimeOptions(context, options, runtimeOptions)
      );
    } catch (error) {
      throw annotateScopeError(error);
    }
  }

  try {
    return await recordsRunner(
      {
        command: "create",
        appType: options.targetAppType,
        formUuid: options.targetFormUuid,
        formData: resolvedFormData,
        ...(options.language ? { language: options.language } : {}),
      },
      buildRecordsRuntimeOptions(context, options, runtimeOptions)
    );
  } catch (error) {
    throw annotateScopeError(error);
  }
}

async function runConnectorCommand(options, runtimeOptions = {}) {
  const base = buildCapabilitySummary();
  if (options.command === "capabilities") {
    return {
      success: true,
      operation: "capabilities",
      ...base,
    };
  }

  if (["create", "update", "test"].includes(options.command)) {
    return {
      success: false,
      unsupported: true,
      browserOnly: true,
      operation: options.command,
      name: options.name || null,
      ...base,
      message: "当前 create/update/test 仍对应官方设计器连接器能力，需浏览器配置；建议先使用 preview-sync / run-sync 做 API 级表单同步。",
    };
  }

  ensureSyncOptions(options);
  const context = runtimeOptions.context || loadProjectContext(__dirname);
  const recordsRunner = runtimeOptions.recordsRunner || runRecordsCommand;
  const sourceRecord = await fetchSourceRecord(context, options, runtimeOptions, recordsRunner);
  const resolvedFormData = resolveTemplateValue(options.fieldMap, sourceRecord);
  const resolvedSearchCondition = options.targetSearchCondition
    ? resolveTemplateValue(options.targetSearchCondition, sourceRecord)
    : null;

  if (options.command === "preview-sync") {
    return {
      success: true,
      operation: "preview-sync",
      connectorMode: "api-sync",
      ...base,
      source: {
        appType: options.sourceAppType,
        formUuid: options.sourceFormUuid,
        formInstanceId: options.sourceFormInstanceId,
      },
      target: {
        appType: options.targetAppType,
        formUuid: options.targetFormUuid,
        mode: options.mode,
      },
      sourceRecord,
      resolvedFormData,
      resolvedSearchCondition,
    };
  }

  const targetResult = await writeTargetRecord(
    context,
    options,
    runtimeOptions,
    recordsRunner,
    resolvedFormData,
    resolvedSearchCondition
  );

  return {
    success: true,
    operation: "run-sync",
    connectorMode: "api-sync",
    ...base,
    source: {
      appType: options.sourceAppType,
      formUuid: options.sourceFormUuid,
      formInstanceId: options.sourceFormInstanceId,
    },
    target: {
      appType: options.targetAppType,
      formUuid: options.targetFormUuid,
      mode: options.mode,
    },
    resolvedFormData,
    resolvedSearchCondition,
    result: targetResult,
  };
}

async function main(argv = process.argv.slice(2)) {
  const options = parseArgs(argv);
  if (options.help) {
    printHelp();
    return;
  }
  process.stdout.write(`${JSON.stringify(await runConnectorCommand(options), null, 2)}\n`);
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}

module.exports = {
  buildCapabilitySummary,
  parseArgs,
  resolveTemplateValue,
  runConnectorCommand,
};
