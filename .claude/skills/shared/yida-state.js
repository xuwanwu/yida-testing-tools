"use strict";

const fs = require("fs");
const path = require("path");

const { findProjectRoot } = require("./yida-runtime");

const STATE_FILE_NAME = "yida-state.json";

function isPlainObject(value) {
  return value && typeof value === "object" && !Array.isArray(value);
}

function createEmptyState() {
  return {
    version: 1,
    updatedAt: null,
    serverAuth: {},
    resources: {},
  };
}

function normalizeState(input) {
  const state = createEmptyState();
  if (!isPlainObject(input)) {
    return state;
  }

  state.version = typeof input.version === "number" ? input.version : 1;
  state.updatedAt = typeof input.updatedAt === "string" ? input.updatedAt : null;
  state.serverAuth = isPlainObject(input.serverAuth) ? { ...input.serverAuth } : {};
  state.resources = isPlainObject(input.resources) ? { ...input.resources } : {};
  return state;
}

function resolveProjectRoot(projectRoot) {
  return projectRoot ? path.resolve(projectRoot) : findProjectRoot([process.cwd(), __dirname]);
}

function getStateFile(projectRoot) {
  return path.join(resolveProjectRoot(projectRoot), ".cache", STATE_FILE_NAME);
}

function loadState(projectRoot) {
  const stateFile = getStateFile(projectRoot);
  if (!fs.existsSync(stateFile)) {
    return createEmptyState();
  }

  try {
    const content = fs.readFileSync(stateFile, "utf-8").trim();
    if (!content) {
      return createEmptyState();
    }
    return normalizeState(JSON.parse(content));
  } catch (error) {
    throw new Error(`读取状态文件失败: ${stateFile}`);
  }
}

function deepMerge(target, patch) {
  if (!isPlainObject(patch)) {
    return patch;
  }

  const base = isPlainObject(target) ? { ...target } : {};
  for (const [key, value] of Object.entries(patch)) {
    if (isPlainObject(value)) {
      base[key] = deepMerge(base[key], value);
    } else {
      base[key] = value;
    }
  }
  return base;
}

function saveState(projectRoot, state) {
  const stateFile = getStateFile(projectRoot);
  fs.mkdirSync(path.dirname(stateFile), { recursive: true });

  const normalized = normalizeState(state);
  normalized.updatedAt = new Date().toISOString();

  fs.writeFileSync(stateFile, `${JSON.stringify(normalized, null, 2)}\n`, "utf-8");
  return normalized;
}

function mergeState(projectRoot, patch) {
  const current = loadState(projectRoot);
  return saveState(projectRoot, deepMerge(current, patch));
}

module.exports = {
  createEmptyState,
  getStateFile,
  loadState,
  mergeState,
  normalizeState,
  saveState,
};
