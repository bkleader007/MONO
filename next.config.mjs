/** @type {import('next').NextConfig} */
export default process.env.MONO_THREAD_BUILD === '1'
  ? { experimental: { workerThreads: true, useTypeScriptCli: false, cpus: 2 } }
  : {}
