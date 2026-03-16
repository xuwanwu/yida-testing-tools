#!/usr/bin/env node
"use strict";

const http = require("http");
const https = require("https");
const querystring = require("querystring");

const {
  isCsrfTokenExpired,
  isLoginExpired,
  loadCookieData,
  loadProjectContext,
  refreshCsrfToken,
  resolveBaseUrl,
  triggerLogin,
} = require("../../shared/yida-runtime");

const RUNTIME = loadProjectContext(__dirname);
const PREFIX = "_view";
const SCHEMA_VERSION = "V5";
const DOMAIN_CODE = "tEXDRG";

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
  try {
    return JSON.parse(value);
  } catch (error) {
    throw new Error(`${label} 不是合法 JSON: ${error.message}`);
  }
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

function normalizeMiniResource(value) {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error("--mini-resource 必须是非负整数");
  }
  return parsed;
}

function applySettingsOption(options, rawSettings) {
  const parsed = readJsonInput(rawSettings, "settings");
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("settings 必须是 JSON 对象");
  }
  options.settings = {
    ...options.settings,
    ...parsed,
  };
}

function parseArgs(argv = process.argv.slice(2)) {
  if (argv.length === 0 || argv[0] === "--help" || argv[0] === "-h") {
    return {
      command: "help",
      help: true,
    };
  }

  const command = argv[0];
  const options = {
    command,
    settings: {},
  };
  let cursor = 1;

  switch (command) {
    case "inspect":
    case "update":
      options.appType = argv[cursor++];
      options.formUuid = argv[cursor++];
      break;
    default:
      throw new Error(`未知命令: ${command}`);
  }

  while (cursor < argv.length) {
    const arg = argv[cursor];
    switch (arg) {
      case "--settings":
        applySettingsOption(options, readOptionValue(argv, cursor, "--settings"));
        cursor += 2;
        break;
      case "--show-title":
        options.settings.showTitle = normalizeBooleanText(
          readOptionValue(argv, cursor, "--show-title"),
          "--show-title"
        );
        cursor += 2;
        break;
      case "--page-bg-color":
        options.settings.pageBackgroundColor = readOptionValue(argv, cursor, "--page-bg-color");
        cursor += 2;
        break;
      case "--content-bg-color":
        options.settings.contentBgColor = readOptionValue(argv, cursor, "--content-bg-color");
        cursor += 2;
        break;
      case "--content-bg-color-mobile":
        options.settings.contentBgColorMobile = readOptionValue(argv, cursor, "--content-bg-color-mobile");
        cursor += 2;
        break;
      case "--content-padding":
        options.settings.contentPadding = readOptionValue(argv, cursor, "--content-padding");
        cursor += 2;
        break;
      case "--content-padding-mobile":
        options.settings.contentPaddingMobile = readOptionValue(argv, cursor, "--content-padding-mobile");
        cursor += 2;
        break;
      case "--content-margin":
        options.settings.contentMargin = readOptionValue(argv, cursor, "--content-margin");
        cursor += 2;
        break;
      case "--content-margin-mobile":
        options.settings.contentMarginMobile = readOptionValue(argv, cursor, "--content-margin-mobile");
        cursor += 2;
        break;
      case "--mini-resource":
        options.miniResource = normalizeMiniResource(readOptionValue(argv, cursor, "--mini-resource"));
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

  if (command === "update" && Object.keys(options.settings).length === 0 && options.miniResource === undefined) {
    throw new Error("update 至少需要一个设置项或 --mini-resource");
  }

  return options;
}

function printHelp() {
  console.error("用法:");
  console.error("  node page-settings.js inspect <appType> <formUuid>");
  console.error("  node page-settings.js update <appType> <formUuid> [--show-title true|false] [--page-bg-color '#fff']");
  console.error("  node page-settings.js update <appType> <formUuid> [--content-bg-color white] [--content-padding 24] [--content-margin 0] [--mini-resource 8]");
  console.error("  node page-settings.js update <appType> <formUuid> --settings '{\"showTitle\":true,\"pageBackgroundColor\":\"#f5f5f5\"}'");
}

function sendSessionRequest(authRef, requestSpec) {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(authRef.baseUrl);
    const isHttps = parsedUrl.protocol === "https:";
    const requestModule = isHttps ? https : http;
    const queryString = requestSpec.queryParams
      ? querystring.stringify(requestSpec.queryParams)
      : "";
    const requestPath = queryString
      ? `${requestSpec.path}${requestSpec.path.includes("?") ? "&" : "?"}${queryString}`
      : requestSpec.path;
    const postData = requestSpec.formData
      ? querystring.stringify(requestSpec.formData)
      : "";

    const requestOptions = {
      hostname: parsedUrl.hostname,
      port: parsedUrl.port || (isHttps ? 443 : 80),
      path: requestPath,
      method: requestSpec.method,
      headers: {
        Origin: authRef.baseUrl,
        Referer: `${authRef.baseUrl}/`,
        Cookie: authRef.cookies.map((cookie) => `${cookie.name}=${cookie.value}`).join("; "),
      },
      timeout: 30000,
    };

    if (requestSpec.formData) {
      requestOptions.headers["Content-Type"] = "application/x-www-form-urlencoded";
      requestOptions.headers["Content-Length"] = Buffer.byteLength(postData);
    }

    const request = requestModule.request(requestOptions, (response) => {
      let responseData = "";
      response.on("data", (chunk) => {
        responseData += chunk;
      });
      response.on("end", () => {
        let parsed;
        try {
          parsed = JSON.parse(responseData);
        } catch (error) {
          resolve({
            success: false,
            errorMsg: `HTTP ${response.statusCode}: 响应非 JSON`,
          });
          return;
        }

        if (isLoginExpired(parsed)) {
          resolve({ __needLogin: true });
          return;
        }
        if (isCsrfTokenExpired(parsed)) {
          resolve({ __csrfExpired: true });
          return;
        }
        resolve(parsed);
      });
    });

    request.on("timeout", () => {
      request.destroy();
      reject(new Error("请求超时"));
    });
    request.on("error", reject);

    if (postData) {
      request.write(postData);
    }
    request.end();
  });
}

function createAuthRef(context, runtimeOptions = {}) {
  const loadCookieDataFn = runtimeOptions.loadCookieData || loadCookieData;
  const triggerLoginFn = runtimeOptions.triggerLogin || triggerLogin;
  let cookieData = runtimeOptions.cookieData;
  if (cookieData === undefined) {
    cookieData = loadCookieDataFn(context);
  }
  if (!cookieData) {
    cookieData = triggerLoginFn(context);
  }
  return {
    cookieData,
    cookies: cookieData.cookies,
    csrfToken: cookieData.csrf_token,
    baseUrl: resolveBaseUrl(context, cookieData),
  };
}

async function requestWithAutoLogin(context, authRef, requestSpec, runtimeOptions = {}) {
  const sendRequest = runtimeOptions.sendRequest || sendSessionRequest;
  const refreshCsrfTokenFn = runtimeOptions.refreshCsrfToken || refreshCsrfToken;
  const triggerLoginFn = runtimeOptions.triggerLogin || triggerLogin;

  let result = await sendRequest(authRef, requestSpec);

  if (result && result.__csrfExpired) {
    const refreshed = refreshCsrfTokenFn(context);
    authRef.cookieData = refreshed;
    authRef.cookies = refreshed.cookies;
    authRef.csrfToken = refreshed.csrf_token;
    authRef.baseUrl = resolveBaseUrl(context, refreshed);
    result = await sendRequest(authRef, requestSpec);
  }

  if (result && result.__needLogin) {
    const relogged = triggerLoginFn(context);
    authRef.cookieData = relogged;
    authRef.cookies = relogged.cookies;
    authRef.csrfToken = relogged.csrf_token;
    authRef.baseUrl = resolveBaseUrl(context, relogged);
    result = await sendRequest(authRef, requestSpec);
  }

  return result;
}

function extractSchemaAndVersion(schemaResult) {
  let version = 1;
  let schemaPayload = schemaResult;

  if (
    schemaResult &&
    schemaResult.content &&
    typeof schemaResult.content === "object" &&
    schemaResult.content.version !== undefined
  ) {
    version = schemaResult.content.version;
  } else if (schemaResult && schemaResult.version !== undefined) {
    version = schemaResult.version;
  }

  if (schemaResult && schemaResult.content !== undefined) {
    schemaPayload = schemaResult.content;
  }

  const schema = typeof schemaPayload === "string"
    ? JSON.parse(schemaPayload)
    : JSON.parse(JSON.stringify(schemaPayload));

  return { schema, version };
}

function findRootPageComponent(schema) {
  if (
    !schema ||
    !Array.isArray(schema.pages) ||
    schema.pages.length === 0 ||
    !Array.isArray(schema.pages[0].componentsTree) ||
    schema.pages[0].componentsTree.length === 0
  ) {
    throw new Error("未找到页面根组件");
  }

  return schema.pages[0].componentsTree[0];
}

function summarizePageSettings(schema) {
  const root = findRootPageComponent(schema);
  const props = root.props || {};
  const pageStyle = props.pageStyle || {};

  return {
    componentName: root.componentName || null,
    className: props.className || null,
    showTitle: props.showTitle !== undefined ? Boolean(props.showTitle) : null,
    pageBackgroundColor: pageStyle.backgroundColor || null,
    contentBgColor: props.contentBgColor || null,
    contentBgColorMobile: props.contentBgColorMobile || null,
    contentPadding: props.contentPadding || null,
    contentPaddingMobile: props.contentPaddingMobile || null,
    contentMargin: props.contentMargin || null,
    contentMarginMobile: props.contentMarginMobile || null,
  };
}

function applySettingsToSchema(schema, settings) {
  const nextSchema = JSON.parse(JSON.stringify(schema));
  const root = findRootPageComponent(nextSchema);
  root.props = root.props || {};
  root.props.pageStyle = root.props.pageStyle || {};

  if (settings.showTitle !== undefined) {
    root.props.showTitle = Boolean(settings.showTitle);
  }
  if (settings.pageBackgroundColor !== undefined) {
    root.props.pageStyle.backgroundColor = settings.pageBackgroundColor;
  }
  if (settings.contentBgColor !== undefined) {
    root.props.contentBgColor = settings.contentBgColor;
  }
  if (settings.contentBgColorMobile !== undefined) {
    root.props.contentBgColorMobile = settings.contentBgColorMobile;
  }
  if (settings.contentPadding !== undefined) {
    root.props.contentPadding = settings.contentPadding;
  }
  if (settings.contentPaddingMobile !== undefined) {
    root.props.contentPaddingMobile = settings.contentPaddingMobile;
  }
  if (settings.contentMargin !== undefined) {
    root.props.contentMargin = settings.contentMargin;
  }
  if (settings.contentMarginMobile !== undefined) {
    root.props.contentMarginMobile = settings.contentMarginMobile;
  }

  return nextSchema;
}

function buildGetSchemaRequest(appType, formUuid) {
  return {
    method: "GET",
    path: `/alibaba/web/${appType}/${PREFIX}/query/formdesign/getFormSchema.json`,
    queryParams: {
      formUuid,
      schemaVersion: SCHEMA_VERSION,
    },
  };
}

function buildSaveSchemaRequest(authRef, appType, formUuid, schema) {
  return {
    method: "POST",
    path: `/dingtalk/web/${appType}/${PREFIX}/query/formdesign/saveFormSchema.json?_stamp=${Date.now()}`,
    formData: {
      _csrf_token: authRef.csrfToken,
      appType,
      prefix: PREFIX,
      content: JSON.stringify(schema),
      formUuid,
      schemaVersion: SCHEMA_VERSION,
      domainCode: DOMAIN_CODE,
      importSchema: true,
    },
  };
}

function buildMiniResourceRequest(authRef, appType, formUuid, version, miniResource) {
  return {
    method: "POST",
    path: `/dingtalk/web/${appType}/query/formdesign/updateFormConfig.json`,
    formData: {
      _csrf_token: authRef.csrfToken,
      formUuid,
      version,
      configType: "MINI_RESOURCE",
      value: miniResource,
    },
  };
}

async function runPageSettingsCommand(options, runtimeOptions = {}) {
  const context = runtimeOptions.context || loadProjectContext(__dirname);
  const authRef = createAuthRef(context, runtimeOptions);

  const schemaResult = await requestWithAutoLogin(
    context,
    authRef,
    buildGetSchemaRequest(options.appType, options.formUuid),
    runtimeOptions
  );

  if (!schemaResult || schemaResult.success === false) {
    throw new Error(schemaResult && schemaResult.errorMsg ? schemaResult.errorMsg : "获取页面 schema 失败");
  }

  const { schema, version } = extractSchemaAndVersion(schemaResult);
  const currentSettings = summarizePageSettings(schema);

  if (options.command === "inspect") {
    return {
      success: true,
      operation: "inspect",
      appType: options.appType,
      formUuid: options.formUuid,
      version,
      settings: currentSettings,
    };
  }

  const nextSchema = applySettingsToSchema(schema, options.settings);
  const nextSettings = summarizePageSettings(nextSchema);
  const changedKeys = Object.keys(options.settings).filter((key) => {
    const before = key === "pageBackgroundColor" ? currentSettings.pageBackgroundColor : currentSettings[key];
    const after = key === "pageBackgroundColor" ? nextSettings.pageBackgroundColor : nextSettings[key];
    return JSON.stringify(before) !== JSON.stringify(after);
  });

  let saveResult = null;
  if (changedKeys.length > 0) {
    saveResult = await requestWithAutoLogin(
      context,
      authRef,
      buildSaveSchemaRequest(authRef, options.appType, options.formUuid, nextSchema),
      runtimeOptions
    );

    if (!saveResult || saveResult.success === false) {
      throw new Error(saveResult && saveResult.errorMsg ? saveResult.errorMsg : "保存页面 schema 失败");
    }
  }

  let configResult = null;
  if (options.miniResource !== undefined) {
    configResult = await requestWithAutoLogin(
      context,
      authRef,
      buildMiniResourceRequest(authRef, options.appType, options.formUuid, version, options.miniResource),
      runtimeOptions
    );
    if (!configResult || configResult.success === false) {
      throw new Error(configResult && configResult.errorMsg ? configResult.errorMsg : "更新 MINI_RESOURCE 失败");
    }
  }

  return {
    success: true,
    operation: "update",
    appType: options.appType,
    formUuid: options.formUuid,
    version,
    changedKeys,
    applied: {
      ...nextSettings,
      ...(options.miniResource !== undefined ? { miniResource: options.miniResource } : {}),
    },
    raw: {
      saveSchema: saveResult,
      updateFormConfig: configResult,
    },
  };
}

async function main() {
  const options = parseArgs();
  if (options.help) {
    printHelp();
    return;
  }
  const result = await runPageSettingsCommand(options);
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}

module.exports = {
  applySettingsToSchema,
  parseArgs,
  runPageSettingsCommand,
  summarizePageSettings,
};
