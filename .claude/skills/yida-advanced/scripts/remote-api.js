#!/usr/bin/env node
"use strict";

function parseArgs(argv = process.argv.slice(2)) {
  if (argv.length === 0 || argv[0] === "--help" || argv[0] === "-h") {
    return { command: "help", help: true };
  }

  const command = argv[0];
  const options = { command };
  switch (command) {
    case "capabilities":
      return options;
    case "create":
    case "update":
      options.name = argv[1] || "";
      return options;
    default:
      throw new Error(`未知命令: ${command}`);
  }
}

function printHelp() {
  console.error("用法:");
  console.error("  node remote-api.js capabilities");
  console.error("  node remote-api.js create <name>");
  console.error("  node remote-api.js update <name>");
}

function runRemoteApiCommand(options) {
  const base = {
    domain: "remote-api",
    status: "browser-only",
    browserOnly: true,
    supportedOperations: [],
    browserOnlyOperations: ["designer-config"],
    unsupportedOperations: ["create", "update", "delete", "bind"],
    message: "截至 2026-03-14，远程 API 设计器配置仍以浏览器自动化/人工配置为主，当前未落成稳定公开管理 API 自动化。",
  };

  if (options.command === "capabilities") {
    return {
      success: true,
      operation: "capabilities",
      ...base,
    };
  }

  return {
    success: false,
    unsupported: true,
    operation: options.command,
    name: options.name || null,
    ...base,
  };
}

async function main() {
  const options = parseArgs();
  if (options.help) {
    printHelp();
    return;
  }
  process.stdout.write(`${JSON.stringify(runRemoteApiCommand(options), null, 2)}\n`);
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}

module.exports = {
  parseArgs,
  runRemoteApiCommand,
};

