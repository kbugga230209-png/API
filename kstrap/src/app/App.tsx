import { HashRouter, Route, Routes } from "react-router-dom";
import { Shell } from "@/components/Shell";
import { Dashboard } from "@/pages/Dashboard";
import { Launcher } from "@/pages/Launcher";
import { Performance } from "@/pages/Performance";
import { Graphics } from "@/pages/Graphics";
import { Mods } from "@/pages/Mods";
import { Network } from "@/pages/Network";
import { Profiles } from "@/pages/Profiles";
import { SystemInfo } from "@/pages/SystemInfo";
import { Settings } from "@/pages/Settings";
import { Diagnostics } from "@/pages/Diagnostics";

/**
 * HashRouter, not BrowserRouter: the Tauri build serves from a custom protocol
 * where path-based routing produces 404s on reload. Hash routing is correct for
 * a desktop app and costs nothing.
 */
export function App() {
  return (
    <HashRouter>
      <Shell>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/launcher" element={<Launcher />} />
          <Route path="/performance" element={<Performance />} />
          <Route path="/graphics" element={<Graphics />} />
          <Route path="/mods" element={<Mods />} />
          <Route path="/network" element={<Network />} />
          <Route path="/profiles" element={<Profiles />} />
          <Route path="/system" element={<SystemInfo />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/diagnostics" element={<Diagnostics />} />
          <Route
            path="*"
            element={
              <p className="py-10 text-center text-xs text-ash-400">
                This page does not exist. Use the navigation on the left.
              </p>
            }
          />
        </Routes>
      </Shell>
    </HashRouter>
  );
}
