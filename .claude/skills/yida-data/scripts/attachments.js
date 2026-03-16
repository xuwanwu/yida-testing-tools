#!/usr/bin/env node
"use strict";

const { loadProjectContext } = require("../../shared/yida-runtime");
const tokenRuntime = require("../../shared/token-runtime");

function readOptionValue(argv, index, optionName) {
  const value = argv[index + 1];
  if (!value || value.startsWith("--")) {
    throw new Error(`${optionName} 缺少参数值`);
  }
  return value;
}

function applyCommonOption(options, arg, argv, index) {
  switch (arg) {
    case "--app-key":
      options.appKey = readOptionValue(argv, index, "--app-key");
      return 1;
    case "--app-secret":
      options.appSecret = readOptionValue(argv, index, "--app-secret");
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
    case "--timeout":
      options.timeout = Number(readOptionValue(argv, index, "--timeout"));
      if (!Number.isFinite(options.timeout) || options.timeout <= 0) {
        throw new Error("--timeout 必须是正数");
      }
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
    throw new Error("缺少命令，当前仅支持 temporary-url");
  }
  if (argv[0] === "--help" || argv[0] === "-h") {
    return {
      command: "help",
      help: true,
      timeout: 600,
      forceRefresh: false,
    };
  }

  const options = {
    command: argv[0],
    timeout: 600,
    forceRefresh: false,
  };

  if (options.command !== "temporary-url") {
    throw new Error(`未知命令: ${options.command}`);
  }

  let cursor = 1;
  options.appType = argv[cursor++];
  options.fileUrl = argv[cursor++];

  while (cursor < argv.length) {
    const consumed = applyCommonOption(options, argv[cursor], argv, cursor);
    if (consumed === null) {
      if (argv[cursor] === "--help" || argv[cursor] === "-h") {
        options.help = true;
        cursor += 1;
        continue;
      }
      throw new Error(`未知参数: ${argv[cursor]}`);
    }
    cursor += consumed + 1;
  }

  return options;
}

function printHelp() {
  console.error("用法: node attachments.js temporary-url <appType> <fileUrl> [--timeout 600]");
}

async function runAttachmentsCommand(options, runtimeOptions = {}) {
  const context = runtimeOptions.context || loadProjectContext(__dirname);
  const executionOptions = { ...options, ...runtimeOptions };
  const auth = await tokenRuntime.getServerRuntimeContext(context, {
    overrides: executionOptions,
    forceRefresh: executionOptions.forceRefresh,
    requestJson: executionOptions.requestJson,
    now: executionOptions.now,
    validation: {
      requireSystemToken: true,
      requireUserId: true,
    },
  });
  const sendJson = executionOptions.requestJson || tokenRuntime.requestJson;
  const response = await sendJson({
    url: tokenRuntime.buildApiUrl(
      auth.apiBaseUrl,
      `/v1.0/yida/apps/temporaryUrls/${encodeURIComponent(options.appType)}`,
      {
        systemToken: auth.systemToken,
        userId: auth.userId,
        fileUrl: options.fileUrl,
        timeout: options.timeout,
        ...(options.language ? { language: options.language } : {}),
      }
    ),
    method: "GET",
    headers: tokenRuntime.buildAccessTokenHeaders(auth.accessToken),
  });

  const payload = response.result && typeof response.result === "object" ? response.result : response;
  return {
    success: true,
    operation: "temporary-url",
    appType: options.appType,
    fileUrl: options.fileUrl,
    temporaryUrl: payload.temporaryUrl || payload.url || payload.downloadUrl || null,
    raw: response,
  };
}

async function main(argv = process.argv.slice(2)) {
  try {
    const options = parseArgs(argv);
    if (options.help || options.command === "help") {
      printHelp();
      return 0;
    }

    const result = await runAttachmentsCommand(options);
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
  runAttachmentsCommand,
};
