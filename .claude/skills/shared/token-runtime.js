"use strict";

const http = require("http");
const https = require("https");

const { loadCookieData, loadProjectContext } = require("./yida-runtime");
const yidaState = require("./yida-state");

const DEFAULT_ACCESS_TOKEN_URL = "https://api.dingtalk.com/v1.0/oauth2/accessToken";
const DEFAULT_API_BASE_URL = "https://api.dingtalk.com";
const DEFAULT_REFRESH_SKEW_MS = 60 * 1000;

function getFirstDefinedValue(values) {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }
  return "";
}

function stripTrailingSlash(value, fallback) {
  const resolved = typeof value === "string" && value.trim() ? value.trim() : fallback;
  return resolved.replace(/\/+$/, "");
}

function extractUserIdFromCookieData(cookieData) {
  if (!cookieData || !Array.isArray(cookieData.cookies)) {
    return "";
  }

  for (const cookie of cookieData.cookies) {
    if (cookie && cookie.name === "tianshu_corp_user" && typeof cookie.value === "string") {
      const lastUnderscore = cookie.value.lastIndexOf("_");
      if (lastUnderscore >= 0 && lastUnderscore < cookie.value.length - 1) {
        return cookie.value.slice(lastUnderscore + 1).trim();
      }
    }
  }

  return "";
}

function resolveServerAuthConfig(context, overrides = {}) {
  const config = (context && context.CONFIG && context.CONFIG.serverAuth) || {};
  const state = context && context.PROJECT_ROOT
    ? yidaState.loadState(context.PROJECT_ROOT)
    : yidaState.createEmptyState();
  const cookieData = context ? loadCookieData(context) : null;
  const cookieUserId = extractUserIdFromCookieData(cookieData);

  return {
    appKey: getFirstDefinedValue([
      overrides.appKey,
      process.env.YIDA_APP_KEY,
      process.env.DINGTALK_APP_KEY,
      process.env.DINGTALK_CLIENT_ID,
      config.appKey,
      config.clientId,
    ]),
    appSecret: getFirstDefinedValue([
      overrides.appSecret,
      process.env.YIDA_APP_SECRET,
      process.env.DINGTALK_APP_SECRET,
      process.env.DINGTALK_CLIENT_SECRET,
      config.appSecret,
      config.clientSecret,
    ]),
    agentId: getFirstDefinedValue([
      overrides.agentId,
      process.env.YIDA_AGENT_ID,
      process.env.DINGTALK_AGENT_ID,
      config.agentId,
    ]),
    corpId: getFirstDefinedValue([
      overrides.corpId,
      process.env.YIDA_CORP_ID,
      process.env.DINGTALK_CORP_ID,
      config.corpId,
    ]),
    systemToken: getFirstDefinedValue([
      overrides.systemToken,
      process.env.YIDA_SYSTEM_TOKEN,
      process.env.DINGTALK_YIDA_SYSTEM_TOKEN,
      process.env.DINGTALK_SYSTEM_TOKEN,
      config.systemToken,
      config.token,
    ]),
    userId: getFirstDefinedValue([
      overrides.userId,
      process.env.YIDA_USER_ID,
      process.env.DINGTALK_USER_ID,
      config.userId,
      state.serverAuth && state.serverAuth.userId,
      cookieUserId,
    ]),
    tokenUrl: stripTrailingSlash(
      getFirstDefinedValue([
        overrides.tokenUrl,
        process.env.YIDA_ACCESS_TOKEN_URL,
        process.env.DINGTALK_ACCESS_TOKEN_URL,
        config.tokenUrl,
      ]),
      DEFAULT_ACCESS_TOKEN_URL
    ),
    apiBaseUrl: stripTrailingSlash(
      getFirstDefinedValue([
        overrides.apiBaseUrl,
        process.env.YIDA_API_BASE_URL,
        process.env.DINGTALK_API_BASE_URL,
        config.apiBaseUrl,
      ]),
      DEFAULT_API_BASE_URL
    ),
  };
}

function validateServerAuthConfig(config, options = {}) {
  const missing = [];
  if (!config.appKey) {
    missing.push("appKey");
  }
  if (!config.appSecret) {
    missing.push("appSecret");
  }
  if (options.requireAgentId && !config.agentId) {
    missing.push("agentId");
  }
  if (options.requireCorpId && !config.corpId) {
    missing.push("corpId");
  }
  if (options.requireSystemToken && !config.systemToken) {
    missing.push("systemToken");
  }
  if (options.requireUserId && !config.userId) {
    missing.push("userId");
  }
  return missing;
}

function normalizeAccessTokenResponse(responseJson) {
  if (!responseJson || typeof responseJson !== "object") {
    throw new Error("access_token 响应为空");
  }

  const source = responseJson.result && typeof responseJson.result === "object"
    ? responseJson.result
    : responseJson;

  const accessToken = source.accessToken || source.access_token;
  const expiresIn = Number(source.expireIn || source.expiresIn || source.expires_in || 7200);

  if (!accessToken) {
    throw new Error("access_token 响应缺少 accessToken");
  }

  return {
    accessToken,
    expiresIn: Number.isFinite(expiresIn) && expiresIn > 0 ? expiresIn : 7200,
  };
}

function parseTime(value) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim()) {
    const parsed = Date.parse(value);
    if (!Number.isNaN(parsed)) {
      return parsed;
    }
  }
  return NaN;
}

function isAccessTokenExpired(tokenState, now = Date.now(), skewMs = DEFAULT_REFRESH_SKEW_MS) {
  if (!tokenState || !tokenState.accessToken) {
    return true;
  }

  const expiresAt = parseTime(tokenState.expiresAt);
  if (!Number.isFinite(expiresAt)) {
    return true;
  }

  return expiresAt - skewMs <= now;
}

function requestJson(options) {
  const requestUrl = new URL(options.url);
  const body = options.body === undefined ? "" : JSON.stringify(options.body);
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  if (body) {
    headers["Content-Length"] = Buffer.byteLength(body);
  }

  const requestOptions = {
    hostname: requestUrl.hostname,
    port: requestUrl.port || (requestUrl.protocol === "https:" ? 443 : 80),
    path: `${requestUrl.pathname}${requestUrl.search}`,
    method: options.method || "POST",
    headers,
    timeout: options.timeout || 30_000,
  };

  const requestModule = requestUrl.protocol === "https:" ? https : http;

  return new Promise((resolve, reject) => {
    const request = requestModule.request(requestOptions, (response) => {
      let raw = "";
      response.on("data", (chunk) => {
        raw += chunk;
      });
      response.on("end", () => {
        let parsed;
        try {
          parsed = raw ? JSON.parse(raw) : {};
        } catch (error) {
          reject(new Error(`接口响应不是 JSON: ${raw.slice(0, 200)}`));
          return;
        }

        if (response.statusCode >= 400) {
          const errorMessage = parsed.errmsg || parsed.message || parsed.errorMsg || `HTTP ${response.statusCode}`;
          reject(new Error(errorMessage));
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

    if (body) {
      request.write(body);
    }
    request.end();
  });
}

function buildApiUrl(baseUrl, pathname, query = {}) {
  const normalizedBaseUrl = stripTrailingSlash(baseUrl, DEFAULT_API_BASE_URL);
  const normalizedPathname = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const url = new URL(`${normalizedBaseUrl}${normalizedPathname}`);

  for (const [key, value] of Object.entries(query || {})) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    url.searchParams.set(key, String(value));
  }

  return url.toString();
}

async function fetchAccessToken(config, options = {}) {
  const sendJson = options.requestJson || requestJson;
  const now = options.now ? options.now() : Date.now();

  const responseJson = await sendJson({
    url: config.tokenUrl,
    method: "POST",
    body: {
      appKey: config.appKey,
      appSecret: config.appSecret,
    },
  });

  const normalized = normalizeAccessTokenResponse(responseJson);
  return {
    accessToken: normalized.accessToken,
    expiresIn: normalized.expiresIn,
    fetchedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + normalized.expiresIn * 1000).toISOString(),
  };
}

async function getServerAccessToken(contextOrScriptDir, options = {}) {
  const context = contextOrScriptDir && contextOrScriptDir.PROJECT_ROOT
    ? contextOrScriptDir
    : loadProjectContext(contextOrScriptDir || __dirname);
  const now = options.now ? options.now() : Date.now();
  const overrides = options.overrides || {};
  const config = resolveServerAuthConfig(context, overrides);
  const missing = validateServerAuthConfig(config, options.validation || {});

  if (missing.length > 0) {
    throw new Error(`缺少服务端鉴权配置: ${missing.join(", ")}`);
  }

  const currentState = yidaState.loadState(context.PROJECT_ROOT);
  const cachedAuth = currentState.serverAuth || {};
  const sameTarget =
    cachedAuth.appKey === config.appKey &&
    cachedAuth.tokenUrl === config.tokenUrl &&
    cachedAuth.apiBaseUrl === config.apiBaseUrl;

  if (!options.forceRefresh && sameTarget && !isAccessTokenExpired(cachedAuth, now)) {
    return {
      mode: "token",
      cached: true,
      appKey: config.appKey,
      agentId: config.agentId || null,
      corpId: config.corpId || null,
      userId: config.userId || cachedAuth.userId || null,
      hasSystemToken: Boolean(config.systemToken),
      tokenUrl: config.tokenUrl,
      apiBaseUrl: config.apiBaseUrl,
      accessToken: cachedAuth.accessToken,
      expiresAt: cachedAuth.expiresAt,
      expiresIn: cachedAuth.expiresIn || null,
      stateFile: yidaState.getStateFile(context.PROJECT_ROOT),
    };
  }

  const freshToken = await fetchAccessToken(config, options);
  yidaState.mergeState(context.PROJECT_ROOT, {
    serverAuth: {
      mode: "token",
      appKey: config.appKey,
      agentId: config.agentId || null,
      corpId: config.corpId || null,
      userId: config.userId || null,
      tokenUrl: config.tokenUrl,
      apiBaseUrl: config.apiBaseUrl,
      accessToken: freshToken.accessToken,
      expiresAt: freshToken.expiresAt,
      expiresIn: freshToken.expiresIn,
      lastValidatedAt: freshToken.fetchedAt,
    },
  });

  return {
    mode: "token",
    cached: false,
    appKey: config.appKey,
    agentId: config.agentId || null,
    corpId: config.corpId || null,
    userId: config.userId || null,
    hasSystemToken: Boolean(config.systemToken),
    tokenUrl: config.tokenUrl,
    apiBaseUrl: config.apiBaseUrl,
    accessToken: freshToken.accessToken,
    expiresAt: freshToken.expiresAt,
    expiresIn: freshToken.expiresIn,
    stateFile: yidaState.getStateFile(context.PROJECT_ROOT),
  };
}

async function getServerRuntimeContext(contextOrScriptDir, options = {}) {
  const context = contextOrScriptDir && contextOrScriptDir.PROJECT_ROOT
    ? contextOrScriptDir
    : loadProjectContext(contextOrScriptDir || __dirname);
  const auth = await getServerAccessToken(context, options);
  const config = resolveServerAuthConfig(context, options.overrides || {});
  const missing = validateServerAuthConfig(config, options.validation || {});

  if (missing.length > 0) {
    throw new Error(`缺少服务端鉴权配置: ${missing.join(", ")}`);
  }

  return {
    ...auth,
    context,
    systemToken: config.systemToken || null,
    userId: config.userId || auth.userId || null,
  };
}

function buildAccessTokenHeaders(accessToken) {
  if (!accessToken) {
    throw new Error("accessToken 不能为空");
  }

  return {
    "x-acs-dingtalk-access-token": accessToken,
  };
}

async function requestServerJson(contextOrScriptDir, requestOptions = {}, options = {}) {
  const runtimeContext = await getServerRuntimeContext(contextOrScriptDir, options);
  const sendJson = options.requestJson || requestJson;
  const url = requestOptions.url || buildApiUrl(
    runtimeContext.apiBaseUrl,
    requestOptions.pathname || "/",
    requestOptions.query || {}
  );
  return sendJson({
    ...requestOptions,
    url,
    headers: {
      ...(requestOptions.headers || {}),
      ...buildAccessTokenHeaders(runtimeContext.accessToken),
    },
  });
}

module.exports = {
  DEFAULT_ACCESS_TOKEN_URL,
  DEFAULT_API_BASE_URL,
  buildApiUrl,
  buildAccessTokenHeaders,
  fetchAccessToken,
  getServerAccessToken,
  getServerRuntimeContext,
  isAccessTokenExpired,
  normalizeAccessTokenResponse,
  requestJson,
  requestServerJson,
  resolveServerAuthConfig,
  validateServerAuthConfig,
};
