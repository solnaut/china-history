import type { CapacitorConfig } from '@capacitor/cli'

export default {
  appId: 'com.solnaut.chinahistory',
  appName: '山河纪',
  webDir: 'dist',
  plugins: { CapacitorHttp: { enabled: true } },
} satisfies CapacitorConfig
