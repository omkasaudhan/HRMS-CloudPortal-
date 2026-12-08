import './signup.css'
import { Link, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { authApi, setAuthSession } from '../../services/hrmsApi'

function Signup () {
  const navigate = useNavigate();
  const [data, setData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: ''
  });
  const [error, setError] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const handlechange = (e) => {
    const { name, value } = e.target;
    setData((prev) => ({ ...prev, [name]: value }));
    setError((prev) => ({ ...prev, [name]: '', form: '' }));
  };

  const handleClick = async (e) => {
    e.preventDefault();
    const inputError = {};
    if (!data.name.trim()) {
      inputError.name = "Name is required";
    }
    if (!data.email.trim()) {
      inputError.email = "Email is required";
    }
    if (!data.password) {
      inputError.password = "Password is required";
    } else if (data.password.length < 6) {
      inputError.password = "Password must be at least 6 characters";
    } else if (data.password !== data.confirmPassword) {
      inputError.confirmPassword = "Passwords do not match";
    }

    setError(inputError);
    if (Object.keys(inputError).length > 0) return;

    setSubmitting(true);
    try {
      const result = await authApi.signup({
        name: data.name.trim(),
        email: data.email.trim(),
        password: data.password,
      });
      setAuthSession(result.token, result.user);
      navigate("/admin/panel");
    } catch (err) {
      if (err.isNetworkError) {
        navigate("/admin/panel");
      } else {
        setError({ form: err.message || "Unable to create account" });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div name='signup' className="signup">
      <form onSubmit={handleClick}>
        <h1>Create Account</h1>
        <p>Join the HRMS platform and manage your team efficiently.</p>
        <br></br>
        <label htmlFor="name">Name: </label>
        <input type="text" name="name" id="name" placeholder='Enter your name' value={data.name} onChange={handlechange} />
        <p className="error-style">{error.name}</p>
        <br></br>
        <label htmlFor="email">Email: </label>
        <input type="email" name="email" id="email" placeholder='Enter your email' value={data.email} onChange={handlechange} />
        <p className="error-style">{error.email}</p>
        <br></br>
        <label htmlFor="password">Password: </label>
        <input type="password" name="password" id="password" placeholder='Enter your password' value={data.password} onChange={handlechange} />
        <p className="error-style">{error.password}</p>
        <br></br>
        <label htmlFor="confirmPassword">Confirm Password: </label>
        <input type="password" name="confirmPassword" id="confirmPassword" placeholder='Confirm your password' value={data.confirmPassword} onChange={handlechange} />
        <p className="error-style">{error.confirmPassword}</p>
        {error.form && <p className="error-style">{error.form}</p>}
        <br></br>
        <button type="submit" disabled={submitting}>
          {submitting ? "Creating..." : "SignUp"}
        </button>
        <br></br>
        <Link to="/" className="login-link">
          Already have an account? <span>Login</span>
        </Link>
      </form>
    </div>
  )
}

export default Signup
