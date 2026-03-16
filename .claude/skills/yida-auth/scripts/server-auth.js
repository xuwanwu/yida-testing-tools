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

function parseArgs(argv = process.argv.slice(2)) {
  const options = {
    forceRefresh: false,
    help: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    switch (arg) {
      case "--app-key":
        options.appKey = readOptionValue(argv, index, "--app-key");
        index += 1;
        break;
      case "--app-secret":
        options.appSecret = readOptionValue(argv, index, "--app-secret");
        index += 1;
        break;
      case "--agent-id":
        options.agentId = readOptionValue(argv, index, "--agent-id");
        index += 1;
        break;
      case "--corp-id":
        options.corpId = readOptionValue(argv, index, "--corp-id");
        index += 1;
        break;
      case "--system-token":
        options.systemToken = readOptionValue(argv, index, "--system-token");
        index += 1;
        break;
      case "--user-id":
        options.userId = readOptionValue(argv, index, "--user-id");
        index += 1;
        break;
      case "--token-url":
        options.tokenUrl = readOptionValue(argv, index, "--token-url");
        index += 1;
        break;
      case "--api-base-url":
        options.apiBaseUrl = readOptionValue(argv, index, "--api-base-url");
        index += 1;
        break;
      case "--force-refresh":
        options.forceRefresh = true;
        break;
      case "--help":
      case "-h":
        options.help = true;
        break;
      default:
        throw new Error(`未知参数: ${arg}`);
    }
  }

  return options;
}

function printHelp() {
  console.error("用法: node server-auth.js [--app-key xxx] [--app-secret xxx] [--agent-id xxx] [--corp-id xxx]");
  console.error("可选参数:");
  console.error("  --system-token <token>  Yida 业务接口所需 systemToken");
  console.error("  --user-id <id>          Yida 业务接口所需 userId");
  console.error("  --token-url <url>       access_token 接口地址");
  console.error("  --api-base-url <url>    服务端 API 根地址");
  console.error("  --force-refresh         忽略缓存，强制刷新 token");
}

async function runServerAuth(options = {}, runtimeOptions = {}) {
  const context = runtimeOptions.context || loadProjectContext(__dirname);
  return tokenRuntime.getServerAccessToken(context, {
    overrides: options,
    forceRefresh: options.forceRefresh,
    requestJson: runtimeOptions.requestJson,
    now: runtimeOptions.now,
  });
}

async function main(argv = process.argv.slice(2)) {
  try {
    const options = parseArgs(argv);
    if (options.help) {
      printHelp();
      return 0;
    }

    const result = await runServerAuth(options);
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
  runServerAuth,
};
