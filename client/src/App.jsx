import Login from './component/login/Comp1'
import Signup from './component/signup/Signup'
import AdminPanel from './component/AdminPanel/AdminPanel'
import Dashboad from './component/AdminPanel/Dashboard'
import Employee from "./component/AdminPanel/Employee";
import Attendance from "./component/AdminPanel/Attendence";
import Projects from "./component/AdminPanel/Projects";
import Reports from "./component/AdminPanel/Reports";
import Settings from "./component/AdminPanel/Settings";
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
function App() {
  return (
    <>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/admin/panel" element={<AdminPanel />}>
            <Route index element={<Dashboad />} />
            <Route path="employee" element={<Employee />} />
            <Route path="attendance" element={<Attendance />} />
            <Route path="projects" element={<Projects />} />
            <Route path="project" element={<Navigate to="/admin/panel/projects" replace />} />
            <Route path="reports" element={<Reports />} />
            <Route path="report" element={<Navigate to="/admin/panel/reports" replace />} />
            <Route path="settings" element={<Settings />} />
          </Route>
        </Routes>
      </BrowserRouter>   
    </>
  );
}

export default App;
