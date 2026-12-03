import { Routes, Route, Navigate, Outlet, useLocation } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import History from "./pages/History.jsx";
import Settings from "./pages/Settings.jsx";
import VehicleBrowser from "./pages/VehicleBrowser.jsx";
import IntelHub from "./pages/IntelHub.jsx";
import AuthGate from "./components/AuthGate.jsx";
import Landing from "./pages/Landing.jsx";
import Garages from "./pages/Garages.jsx";
import DeviceSignIn from "./pages/DeviceSignIn.jsx";
import Overview from "./pages/Overview.jsx";

function Home() {
  const { search } = useLocation();
  if (new URLSearchParams(search).has("snapshot"))
    return <Navigate to={"/workspace" + search} replace />;
  return <Landing />;
}

function PrivateLayout() {
  return (
    <AuthGate>
      <Layout>
        <Outlet />
      </Layout>
    </AuthGate>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/sign-in" element={<AuthGate />} />
      <Route
        path="/device-sign-in"
        element={
          <AuthGate>
            <DeviceSignIn />
          </AuthGate>
        }
      />
      <Route element={<PrivateLayout />}>
        <Route path="/workspace" element={<Workspace />} />
        <Route path="/scan" element={<Dashboard scanOnly />} />
        <Route path="/history" element={<History />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/vehicles" element={<VehicleBrowser />} />
        <Route path="/garages" element={<Garages />} />
        <Route path="/hub" element={<IntelHub />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function Workspace() {
  const { search } = useLocation();
  return new URLSearchParams(search).has("snapshot") ? (
    <Dashboard reportOnly />
  ) : (
    <Overview />
  );
}
