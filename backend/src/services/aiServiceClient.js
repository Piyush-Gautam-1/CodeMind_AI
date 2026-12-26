import axios from 'axios';
import { env } from '../config/env.js';

export const aiServiceClient = axios.create({
  baseURL: env.aiServiceUrl,
  timeout: env.aiServiceTimeoutMs,
  headers: {
    'Content-Type': 'application/json',
    'X-AI-Service-Key': env.aiServiceApiKey,
  },
});

export async function checkAIServiceHealth() {
  const { data } = await aiServiceClient.get('/health');
  return data;
}

export async function indexRepositoryInAI({
  repositoryId,
  fullName,
  defaultBranch,
  githubToken,
}) {
  const { data } = await aiServiceClient.post(
    '/indexing/index',
    {
      repository_id: String(repositoryId),
      full_name: fullName,
      default_branch: defaultBranch,
      github_token: githubToken || null,
    },
    { timeout: 300000 }
  );
  return data;
}

export async function deleteRepositoryVectorsInAI(repositoryId) {
  const { data } = await aiServiceClient.delete(
    `/indexing/repository/${String(repositoryId)}`
  );
  return data;
}

export async function syncRepositoryInAI({
  repositoryId,
  fullName,
  commitSha,
  addedFiles = [],
  modifiedFiles = [],
  removedFiles = [],
  githubToken = null,
}) {
  const { data } = await aiServiceClient.post(
    '/indexing/sync',
    {
      repository_id: String(repositoryId),
      full_name: fullName,
      commit_sha: commitSha,
      added_files: addedFiles,
      modified_files: modifiedFiles,
      removed_files: removedFiles,
      github_token: githubToken,
    },
    { timeout: 180000 }
  );
  return data;
}

export async function askCodebaseInAI({
  repositoryId,
  query,
  history = [],
  fileFilter = null,
}) {
  const { data } = await aiServiceClient.post('/chat/ask', {
    repository_id: String(repositoryId),
    query,
    history,
    file_filter: fileFilter,
  });
  return data;
}

export async function searchCodebaseInAI({
  repositoryId,
  query,
  language = null,
  topK = 10,
}) {
  const { data } = await aiServiceClient.post('/chat/search', {
    repository_id: String(repositoryId),
    query,
    language,
    top_k: topK,
  });
  return data;
}

export async function analyzeArchitectureInAI({
  repositoryId,
  fullName,
  fileTree = [],
}) {
  const { data } = await aiServiceClient.post('/architecture/analyze', {
    repository_id: String(repositoryId),
    full_name: fullName,
    file_tree: fileTree,
  });
  return data;
}

export async function analyzeIssueInAI({
  repositoryId,
  issueTitle,
  issueDescription,
}) {
  const { data } = await aiServiceClient.post('/issues/analyze', {
    repository_id: String(repositoryId),
    issue_title: issueTitle,
    issue_description: issueDescription,
  });
  return data;
}

export async function generateDocsInAI({
  repositoryId,
  fullName,
  category,
  fileTree = [],
}) {
  const { data } = await aiServiceClient.post('/docs/generate', {
    repository_id: String(repositoryId),
    full_name: fullName,
    category,
    file_tree: fileTree,
  });
  return data;
}

export async function reviewCodeInAI({
  repositoryId,
  filePath = null,
  codeSnippet,
}) {
  const { data } = await aiServiceClient.post('/review/analyze', {
    repository_id: String(repositoryId),
    file_path: filePath,
    code_snippet: codeSnippet,
  });
  return data;
}

export async function runPrecisionEvalInAI({ repositoryId, dataset }) {
  const { data } = await aiServiceClient.post('/evaluation/precision', {
    repository_id: String(repositoryId),
    dataset,
  });
  return data;
}
