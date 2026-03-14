const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

function readJsonIfExists(filePath) {
  if (!fs.existsSync(filePath)) {
    return {};
  }
  return JSON.parse(fs.readFileSync(filePath, "utf-8"));
}

function mergeProjectConfig(baseConfig, localConfig) {
  return {
    ...baseConfig,
    ...localConfig,
    serverAuth: {
      ...((baseConfig && baseConfig.serverAuth) || {}),
      ...((localConfig && localConfig.serverAuth) || {}),
    },
  };
}

function findProjectRoot(startDirs = [process.cwd(), __dirname]) {
  for (const startDir of startDirs) {
    let currentDir = path.resolve(startDir);
    while (currentDir !== path.dirname(currentDir)) {
      if (
        fs.existsSync(path.join(currentDir, "README.md")) ||
        fs.existsSync(path.join(currentDir, ".git"))
      ) {
        return currentDir;
      }
      currentDir = path.dirname(currentDir);
    }
  }
  return process.cwd();
}

function findSkillRoot(scriptDir, projectRoot) {
  let currentDir = path.resolve(scriptDir);
  while (currentDir !== path.dirname(currentDir)) {
    if (
      path.basename(currentDir) === "skills" &&
      fs.existsSync(path.join(currentDir, "yida-login", "scripts", "login.py"))
    ) {
      return currentDir;
    }
    currentDir = path.dirname(currentDir);
  }

  const projectSkillRoot = path.join(projectRoot, ".claude", "skills");
  if (fs.existsSync(path.join(projectSkillRoot, "yida-login", "scripts", "login.py"))) {
    return projectSkillRoot;
  }

  throw new Error("未找到可用的 skills 根目录（缺少 yida-login/scripts/login.py）");
}

function loadProjectContext(scriptDir) {
  const PROJECT_ROOT = findProjectRoot([process.cwd(), scriptDir]);
  const CONFIG_PATH = path.resolve(PROJECT_ROOT, "config.json");
  const CONFIG_LOCAL_PATH = path.resolve(PROJECT_ROOT, "config.local.json");
  const CONFIG = mergeProjectConfig(
    readJsonIfExists(CONFIG_PATH),
    readJsonIfExists(CONFIG_LOCAL_PATH)
  );
  const DEFAULT_BASE_URL = CONFIG.defaultBaseUrl || "https://www.aliwork.com";
  const COOKIE_FILE = path.join(PROJECT_ROOT, ".cache", "cookies.json");
  const SKILLS_ROOT = findSkillRoot(scriptDir, PROJECT_ROOT);
  const LOGIN_SCRIPT = path.join(SKILLS_ROOT, "yida-login", "scripts", "login.py");

  return {
    PROJECT_ROOT,
    CONFIG_PATH,
    CONFIG_LOCAL_PATH,
    CONFIG,
    DEFAULT_BASE_URL,
    COOKIE_FILE,
    SKILLS_ROOT,
    LOGIN_SCRIPT,
  };
}

function extractInfoFromCookies(cookies) {
  let csrfToken = null;
  let corpId = null;
  for (const cookie of cookies) {
    if (cookie.name === "tianshu_csrf_token") {
      csrfToken = cookie.value;
    } else if (cookie.name === "tianshu_corp_user") {
      const lastUnderscore = cookie.value.lastIndexOf("_");
      if (lastUnderscore > 0) {
        corpId = cookie.value.slice(0, lastUnderscore);
      }
    }
  }
  return { csrfToken, corpId };
}

function hydrateCookieData(cookieData) {
  if (!cookieData || !cookieData.cookies || cookieData.cookies.length === 0) {
    return cookieData;
  }

  const { csrfToken, corpId } = extractInfoFromCookies(cookieData.cookies);
  if (csrfToken) cookieData.csrf_token = csrfToken;
  if (corpId) cookieData.corp_id = corpId;
  return cookieData;
}

function loadCookieData(context) {
  if (!fs.existsSync(context.COOKIE_FILE)) {
    return null;
  }
  try {
    const raw = fs.readFileSync(context.COOKIE_FILE, "utf-8").trim();
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const cookieData = Array.isArray(parsed)
      ? { cookies: parsed, base_url: context.DEFAULT_BASE_URL }
      : parsed;
    return hydrateCookieData(cookieData);
  } catch {
    return null;
  }
}

function resolveBaseUrl(context, cookieData) {
  return ((cookieData && cookieData.base_url) || context.DEFAULT_BASE_URL).replace(/\/+$/, "");
}

function isLoginExpired(responseJson) {
  return responseJson && responseJson.success === false && responseJson.errorCode === "307";
}

function isCsrfTokenExpired(responseJson) {
  return (
    responseJson &&
    responseJson.success === false &&
    responseJson.errorCode === "TIANSHU_000030"
  );
}

function parseLoginResult(stdout, expectedKeys, errorLabel) {
  const lines = stdout.trim().split("\n");
  const jsonLine = lines[lines.length - 1];
  const result = JSON.parse(jsonLine);
  for (const key of expectedKeys) {
    if (!result[key]) {
      throw new Error(`${errorLabel}缺少 ${key}`);
    }
  }
  return result;
}

function runLoginScript(context, args = []) {
  if (!fs.existsSync(context.LOGIN_SCRIPT)) {
    throw new Error(`登录脚本不存在: ${context.LOGIN_SCRIPT}`);
  }

  let lastError = null;
  for (const pythonCmd of ["python3", "python"]) {
    try {
      const stdout = execFileSync(pythonCmd, [context.LOGIN_SCRIPT, ...args], {
        encoding: "utf-8",
        stdio: ["inherit", "pipe", "inherit"],
        timeout: args.includes("--refresh-csrf") ? 60_000 : 180_000,
      });
      const result = parseLoginResult(
        stdout,
        args.includes("--refresh-csrf")
          ? ["csrf_token", "cookies"]
          : ["cookies"],
        args.includes("--refresh-csrf") ? "刷新结果" : "登录结果"
      );
      return hydrateCookieData(result);
    } catch (err) {
      if (err && err.code === "ENOENT") {
        lastError = err;
        continue;
      }
      throw err;
    }
  }

  throw lastError || new Error("未找到可用的 Python 命令（python3 / python）");
}

function triggerLogin(context) {
  console.error("\n🔐 登录态失效，正在调用 login.py 重新登录...\n");
  try {
    return runLoginScript(context);
  } catch (err) {
    console.error(`  ❌ 登录失败: ${err.message}`);
    process.exit(1);
  }
}

function refreshCsrfToken(context) {
  console.error("\n🔄 csrf_token 已过期，正在刷新...\n");
  try {
    return runLoginScript(context, ["--refresh-csrf"]);
  } catch (err) {
    console.error(`  ❌ 刷新 csrf_token 失败: ${err.message}`);
    process.exit(1);
  }
}

module.exports = {
  extractInfoFromCookies,
  findProjectRoot,
  findSkillRoot,
  hydrateCookieData,
  isCsrfTokenExpired,
  isLoginExpired,
  loadCookieData,
  loadProjectContext,
  refreshCsrfToken,
  resolveBaseUrl,
  triggerLogin,
};
