import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.moneya.app",
  appName: "MONEYA",
  webDir: "www",
  backgroundColor: "#F5F7F5",
  server: {
    url: "https://moneya-lac.vercel.app",
    cleartext: false
  },
  ios: {
    contentInset: "automatic"
  }
};

export default config;
