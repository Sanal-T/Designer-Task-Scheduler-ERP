module.exports = {
  apps: [
    {
      name: 'designers-task-hub',
      script: './server/index.js',
      cwd: 'd:/Designers Task Scheduler',
      watch: false,
      autorestart: true,
      max_restarts: 100,
      restart_delay: 2000,
      max_memory_restart: '500M',
      env: {
        NODE_ENV: 'production',
        PORT: 5050
      }
    }
  ]
};
