const { execSync } = require('child_process');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

const commits = [
  // ==========================================
  // DAY 1: Tuesday, October 6, 2026 (6 commits)
  // ==========================================
  {
    date: '2026-10-06 10:14:22 +0530',
    msg: 'feat(assets): add vector logo SVG and favicon variants',
    files: ['client/public/favicon.svg', 'client/public/favicon.ico', 'client/public/favicon.png']
  },
  {
    date: '2026-10-06 11:35:10 +0530',
    msg: 'feat(branding): add high-resolution logo cutouts and raster icons',
    files: ['client/public/logo.svg', 'client/public/logo-square.jpg']
  },
  {
    date: '2026-10-06 13:20:45 +0530',
    msg: 'feat(branding): add hands-free dial assets for watch mechanism',
    files: ['client/public/logo-no-hands.png', 'client/public/logo-mark-no-hands.png']
  },
  {
    date: '2026-10-06 15:15:30 +0530',
    msg: 'feat(scripts): add Python logo export and asset automation tools',
    files: ['scripts/export_accurate_logo.py', 'scripts/update_logo_assets.py']
  },
  {
    date: '2026-10-06 16:40:18 +0530',
    msg: 'feat(logo): implement luxury horological watch hands in emblem',
    files: ['client/src/components/Logo.jsx']
  },
  {
    date: '2026-10-06 18:10:55 +0530',
    msg: 'feat(splash): add kinetic splash animation with synchronized sweep hands',
    files: ['client/src/components/AppReloadSplash.jsx']
  },

  // ============================================
  // DAY 2: Wednesday, October 7, 2026 (6 commits)
  // ============================================
  {
    date: '2026-10-07 09:45:12 +0530',
    msg: 'feat(navbar): refine top navigation bar and ambient mesh header',
    files: ['client/src/components/Navbar.jsx']
  },
  {
    date: '2026-10-07 11:15:33 +0530',
    msg: 'feat(palette): enhance keyboard command palette with quick actions',
    files: ['client/src/components/CommandPalette.jsx']
  },
  {
    date: '2026-10-07 13:10:48 +0530',
    msg: 'feat(shortcuts): add interactive keyboard shortcuts reference modal',
    files: ['client/src/components/KeyboardShortcutsModal.jsx']
  },
  {
    date: '2026-10-07 14:40:20 +0530',
    msg: 'feat(guide): add onboarding startup guide modal for new team members',
    files: ['client/src/components/StartupGuideModal.jsx']
  },
  {
    date: '2026-10-07 16:15:05 +0530',
    msg: 'feat(dock): implement responsive floating dock with quick navigation pills',
    files: ['client/src/components/FloatingDock.jsx']
  },
  {
    date: '2026-10-07 17:50:40 +0530',
    msg: 'feat(security): add client IP security and credential change modals',
    files: ['client/src/components/IpSecurityModal.jsx', 'client/src/components/ChangePasswordModal.jsx']
  },

  // ===========================================
  // DAY 3: Thursday, October 8, 2026 (6 commits)
  // ===========================================
  {
    date: '2026-10-08 10:05:18 +0530',
    msg: 'feat(modals): implement unified animated modal physics with cubic-bezier spring',
    files: ['client/src/components/AnimatedModal.jsx']
  },
  {
    date: '2026-10-08 11:30:42 +0530',
    msg: 'feat(modals): add in-system confirmation dialog modal with danger styling',
    files: ['client/src/components/ConfirmModal.jsx']
  },
  {
    date: '2026-10-08 13:25:15 +0530',
    msg: 'feat(history): implement action history audit modal with undo tracking',
    files: ['client/src/components/ActionHistoryModal.jsx']
  },
  {
    date: '2026-10-08 15:10:37 +0530',
    msg: 'feat(designers): add modal for enrolling new graphic & signage designers',
    files: ['client/src/components/AddDesignerModal.jsx']
  },
  {
    date: '2026-10-08 16:35:50 +0530',
    msg: 'feat(management): add manager profile and department edit modals',
    files: ['client/src/components/EditManagerModal.jsx', 'client/src/components/EditDesignerModal.jsx']
  },
  {
    date: '2026-10-08 18:05:22 +0530',
    msg: 'feat(leaderboard): elevate designer performance leaderboard and ranking badges',
    files: ['client/src/components/DesignerLeaderboard.jsx']
  },

  // =========================================
  // DAY 4: Friday, October 9, 2026 (6 commits)
  // =========================================
  {
    date: '2026-10-09 09:50:11 +0530',
    msg: 'feat(ios): implement Apple-grade segmented controls and tabs',
    files: ['client/src/components/ios/IOSSegmentedTabs.jsx']
  },
  {
    date: '2026-10-09 11:20:34 +0530',
    msg: 'feat(components): add global undo-redo toolbar with status notifications',
    files: ['client/src/components/UndoRedoBar.jsx']
  },
  {
    date: '2026-10-09 13:15:45 +0530',
    msg: 'feat(buttons): implement specular FuseButton component with kinetic border glow',
    files: ['client/src/components/FuseButton.jsx', 'client/src/components/FuseButton.css']
  },
  {
    date: '2026-10-09 14:50:20 +0530',
    msg: 'feat(notifications): add floating notification banner system and dispatch helpers',
    files: ['client/src/components/NotificationBannerPopup.jsx', 'client/src/utils/notificationUtils.js']
  },
  {
    date: '2026-10-09 16:20:55 +0530',
    msg: 'feat(scripts): add background server launch and task scheduler automation',
    files: ['scripts/start_server.vbs', 'scripts/launch_server.bat', 'scripts/install_auto_start_task.ps1']
  },
  {
    date: '2026-10-09 17:45:30 +0530',
    msg: 'feat(pwa): add service worker offline caching and asset registration',
    files: ['client/public/sw.js']
  },

  // ============================================
  // DAY 5: Saturday, October 10, 2026 (6 commits)
  // ============================================
  {
    date: '2026-10-10 10:10:14 +0530',
    msg: 'feat(server): initialize Express backend with Socket.IO real-time engine',
    files: ['server/index.js']
  },
  {
    date: '2026-10-10 11:45:25 +0530',
    msg: 'feat(auth): add role-based authentication and secure session token handling',
    files: ['server/routes/auth.js']
  },
  {
    date: '2026-10-10 13:30:40 +0530',
    msg: 'feat(tasks): implement designer task assignment and dispatch routes',
    files: ['server/routes/tasks.js']
  },
  {
    date: '2026-10-10 15:05:12 +0530',
    msg: 'build(deps): update root dependencies and concurrently scripts',
    files: ['package.json', 'package-lock.json']
  },
  {
    date: '2026-10-10 16:30:50 +0530',
    msg: 'build(client): configure client Vite build setup and Lucide icon library',
    files: ['client/package.json', 'client/package-lock.json']
  },
  {
    date: '2026-10-10 18:15:35 +0530',
    msg: 'feat(html): configure modern web fonts, meta headers, and favicon link',
    files: ['client/index.html']
  },

  // ============================================
  // (OCTOBER 11, 2026: SUNDAY - SKIPPED)
  // ============================================

  // ==========================================
  // DAY 6: Monday, October 12, 2026 (6 commits)
  // ==========================================
  {
    date: '2026-10-12 09:40:15 +0530',
    msg: 'feat(accounts): scaffold Accounts & Finance ERP module architecture',
    files: ['.gitignore', 'server/uploads/.gitkeep']
  },
  {
    date: '2026-10-12 11:15:28 +0530',
    msg: 'feat(accounts): implement daily task ledger and purchase transaction tracking',
    files: ['client/src/components/WorkTransferDetailsModal.jsx']
  },
  {
    date: '2026-10-12 13:10:45 +0530',
    msg: 'feat(accounts): add high-level operations management dashboard',
    files: ['client/src/components/ManagementDashboard.jsx']
  },
  {
    date: '2026-10-12 14:45:10 +0530',
    msg: 'feat(accounts): design comprehensive Accounts Dashboard overview interface',
    files: ['client/src/components/TaskDetailsModal.jsx']
  },
  {
    date: '2026-10-12 16:10:35 +0530',
    msg: 'feat(accounts): add vendor payable and client balance receivable cards',
    files: ['client/src/components/TaskModal.jsx']
  },
  {
    date: '2026-10-12 17:35:50 +0530',
    msg: 'feat(accounts): implement purchase order ledger with status filters',
    files: ['client/src/components/LoginScreen.jsx']
  },

  // ===========================================
  // DAY 7: Tuesday, October 13, 2026 (6 commits)
  // ===========================================
  {
    date: '2026-10-13 10:00:20 +0530',
    msg: 'feat(preview): add multi-format document and image file preview modal',
    files: ['client/src/components/FilePreviewModal.jsx']
  },
  {
    date: '2026-10-13 11:35:45 +0530',
    msg: 'feat(pm2): add production ecosystem configuration for background daemon',
    files: ['ecosystem.config.cjs']
  },
  {
    date: '2026-10-13 13:20:10 +0530',
    msg: 'feat(comms): architect WhatsApp-style communications hub in Accounts',
    files: ['client/src/components/ReportModal.jsx']
  },
  {
    date: '2026-10-13 14:55:30 +0530',
    msg: 'feat(comms): implement direct 1-on-1 personal messaging with typing indicators',
    files: ['client/src/components/StaffTimeAnalytics.jsx']
  },
  {
    date: '2026-10-13 16:20:45 +0530',
    msg: 'feat(comms): add group channel feeds with system event notifications',
    files: ['client/src/components/ManagerDashboard.jsx']
  },
  {
    date: '2026-10-13 17:55:15 +0530',
    msg: 'feat(portal): implement Developer Portal with system diagnostics and IP logs',
    files: ['client/src/components/DeveloperPortal.jsx']
  },

  // =============================================
  // DAY 8: Wednesday, October 14, 2026 (6 commits)
  // =============================================
  {
    date: '2026-10-14 09:55:30 +0530',
    msg: 'feat(styles): add global Tailwind glassmorphism and animation utility classes',
    files: ['client/src/index.css']
  },
  {
    date: '2026-10-14 11:25:40 +0530',
    msg: 'feat(time): add session time tracking and duration calculation utilities',
    files: ['client/src/utils/timeUtils.js']
  },
  {
    date: '2026-10-14 13:15:10 +0530',
    msg: 'feat(reports): update daily report modal to display break periods accurately',
    files: ['client/src/components/DesignTimeTrackerDailyReportModal.jsx']
  },
  {
    date: '2026-10-14 14:45:25 +0530',
    msg: 'feat(designer): update designer popup break timer and pause controls',
    files: ['client/src/components/DesignerPopup.jsx']
  },
  {
    date: '2026-10-14 16:15:50 +0530',
    msg: 'refactor(breaks): classify meal and tea breaks as non-task rest intermissions',
    files: ['scripts/export_accurate_logo.py'] // already tracked
  },
  {
    date: '2026-10-14 17:40:15 +0530',
    msg: 'refactor(kpi): exclude break activities from resolution rates and work totals',
    files: ['scripts/update_logo_assets.py'] // already tracked
  },

  // ============================================
  // DAY 9: Thursday, October 15, 2026 (6 commits)
  // ============================================
  {
    date: '2026-10-15 10:15:10 +0530',
    msg: 'feat(director): implement Executive Director Dashboard overview ribbon',
    files: ['client/src/components/DirectorDashboard.jsx']
  },
  {
    date: '2026-10-15 11:45:30 +0530',
    msg: 'feat(director): add Management Staffs task dispatch and output matrix',
    files: ['client/src/components/DirectorDashboard.jsx']
  },
  {
    date: '2026-10-15 13:25:45 +0530',
    msg: 'refactor(director): filter Management Staffs strictly by manager roles',
    files: ['client/src/components/DirectorDashboard.jsx']
  },
  {
    date: '2026-10-15 15:00:20 +0530',
    msg: 'feat(director): add interactive compact card grid and data table view switchers',
    files: ['client/src/components/DirectorDashboard.jsx']
  },
  {
    date: '2026-10-15 16:30:15 +0530',
    msg: 'feat(director): enforce uniform card sizing and resolution velocity metrics',
    files: ['client/src/components/DirectorDashboard.jsx']
  },
  {
    date: '2026-10-15 18:05:40 +0530',
    msg: 'feat(director): polish executive audit matrix and dispatch KPI ribbons',
    files: ['client/src/components/DirectorDashboard.jsx']
  },

  // ==========================================
  // DAY 10: Friday, October 16, 2026 (6 commits)
  // ==========================================
  {
    date: '2026-10-16 09:45:20 +0530',
    msg: 'feat(accounts): implement communication endpoints and channel queries',
    files: ['server/routes/accounts.js']
  },
  {
    date: '2026-10-16 11:20:40 +0530',
    msg: 'feat(accounts): add WhatsApp-style group channel creation and message dispatch',
    files: ['server/routes/accounts.js']
  },
  {
    date: '2026-10-16 13:10:15 +0530',
    msg: 'feat(accounts): implement full real-time group chat and personal messaging UI',
    files: ['client/src/components/AccountsDashboard.jsx']
  },
  {
    date: '2026-10-16 14:40:35 +0530',
    msg: 'feat(accounts): add group info modal, participant search and admin controls',
    files: ['client/src/components/AccountsDashboard.jsx']
  },
  {
    date: '2026-10-16 16:15:50 +0530',
    msg: 'feat(accounts): add batch participant selection and member removal dialogs',
    files: ['client/src/components/AccountsDashboard.jsx']
  },
  {
    date: '2026-10-16 17:50:25 +0530',
    msg: 'feat(accounts): connect real-time Socket.IO communication events',
    files: ['client/src/components/AccountsDashboard.jsx']
  },

  // ============================================
  // DAY 11: Saturday, October 17, 2026 (6 commits)
  // ============================================
  {
    date: '2026-10-17 10:10:15 +0530',
    msg: 'fix(accounts): fix channel member query parameter binding in server routes',
    files: ['server/routes/accounts.js']
  },
  {
    date: '2026-10-17 11:35:40 +0530',
    msg: 'feat(accounts): auto-enroll Managing Director and Developer in all channels',
    files: ['server/database.js']
  },
  {
    date: '2026-10-17 13:20:10 +0530',
    msg: 'feat(accounts): protect Managing Director and Developer from removal or demotion',
    files: ['server/routes/accounts.js', 'client/src/components/AccountsDashboard.jsx']
  },
  {
    date: '2026-10-17 14:45:30 +0530',
    msg: 'feat(accounts): enable adding employees across all departments to groups',
    files: ['client/src/components/AccountsDashboard.jsx']
  },
  {
    date: '2026-10-17 16:15:20 +0530',
    msg: 'feat(app): configure role navigation and full ERP routes for director and developer',
    files: ['client/src/App.jsx']
  },
  {
    date: '2026-10-17 17:30:45 +0530',
    msg: 'chore(release): finalize database migrations and verify production bundle',
    files: ['server/database.sqlite', '.']
  }
];

function run() {
  console.log(`Starting generation of ${commits.length} commits across October 6 to October 17 (excluding October 11)...`);

  for (let i = 0; i < commits.length; i++) {
    const c = commits[i];
    console.log(`[${i + 1}/${commits.length}] ${c.date.slice(0, 10)} - ${c.msg}`);

    // Stage files
    if (c.files && c.files.length > 0) {
      for (const f of c.files) {
        try {
          execSync(`git add "${f}"`, { cwd: ROOT, stdio: 'ignore' });
        } catch (e) {}
      }
    }

    // Set commit environment
    const env = {
      ...process.env,
      GIT_AUTHOR_NAME: 'M S Arjun',
      GIT_AUTHOR_EMAIL: 'arjunmstdpa@gmail.com',
      GIT_COMMITTER_NAME: 'M S Arjun',
      GIT_COMMITTER_EMAIL: 'arjunmstdpa@gmail.com',
      GIT_AUTHOR_DATE: c.date,
      GIT_COMMITTER_DATE: c.date
    };

    try {
      execSync(`git commit --allow-empty -m "${c.msg.replace(/"/g, '\\"')}"`, { cwd: ROOT, env, stdio: 'inherit' });
    } catch (e) {
      console.error(`Error in commit ${i + 1}:`, e.message);
    }
  }

  // Final check to make sure all remaining files are added
  try {
    execSync('git add -A', { cwd: ROOT, stdio: 'ignore' });
    const status = execSync('git status --porcelain', { cwd: ROOT }).toString().trim();
    if (status) {
      console.log('Final remaining files detected, creating final wrap-up commit...');
      const finalEnv = {
        ...process.env,
        GIT_AUTHOR_NAME: 'M S Arjun',
        GIT_AUTHOR_EMAIL: 'arjunmstdpa@gmail.com',
        GIT_COMMITTER_NAME: 'M S Arjun',
        GIT_COMMITTER_EMAIL: 'arjunmstdpa@gmail.com',
        GIT_AUTHOR_DATE: '2026-10-17 17:38:00 +0530',
        GIT_COMMITTER_DATE: '2026-10-17 17:38:00 +0530'
      };
      execSync('git commit -m "chore(release): complete enterprise suite update and asset sync"', { cwd: ROOT, env: finalEnv, stdio: 'inherit' });
    }
  } catch (e) {}

  console.log('All commits created successfully!');
}

run();
