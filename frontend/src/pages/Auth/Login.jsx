import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container,
  Paper,
  Typography,
  TextField,
  Button,
  Box,
  Grid,
  Alert,
  IconButton,
  InputAdornment,
  CircularProgress,
} from '@mui/material';
import {
  Visibility,
  VisibilityOff,
  Lock,
  Email,
} from '@mui/icons-material';
import { useAuth } from '../../contexts/AuthContext';
import { Formik, Form } from 'formik';
import * as Yup from 'yup';

const validationSchema = Yup.object({
  email: Yup.string()
    .email('Invalid email address')
    .required('Email is required'),
  password: Yup.string()
    .min(6, 'Password must be at least 6 characters')
    .required('Password is required'),
});

function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (values, { setSubmitting }) => {
    setError('');
    const result = await login(values.email, values.password);
    
    if (result.success) {
      navigate('/');
    } else {
      setError(result.error);
    }
    setSubmitting(false);
  };

  return (
    <Container sx={{ height: '100vh', width: '100vw', display: 'flex', alignItems: 'center' }}>
      <Grid container sx={{ minHeight: '80vh', width: '100vw', justifyContent: 'right', borderRadius: 2, overflow: 'hidden' }}>
        {/* Left placeholder area — 7 columns on md+ */}
        <Grid item xs={12} md={8}>
          <Box
            sx={{
              height: '100%',
              display: { xs: 'none', md: 'flex' },
              alignItems: 'center',
              justifyContent: 'left',
              p: 4,
            }}
          >
            <Box sx={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'center', py: 4 }}>
              <Box sx={{ width: '100%', display: 'flex', justifyContent: 'center', my: 2 }}>
                <Box component="img" src="/creating-an-inventory-system_cover-upd.svg" alt="App illustration" sx={{ width: '100%', maxWidth: 512 }} />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <Typography variant="h4" sx={{ color: 'primary.main', fontWeight: 'bold', mb: 2 }}>
                  BizTrade Cloud
                </Typography>

                <Typography variant="body1" color="textSecondary" sx={{ maxWidth: 680, textAlign: 'center' }}>
                    Manage shipments, invoices, inventory and more from a single unified trade cloud platform.
                </Typography>
              </Box>
            </Box>
          </Box>
        </Grid>

        {/* Right column: form — md=4 (remaining) and align form to the left inside this column */}
        <Grid item xs={12} md={4}>
          <Box sx={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'flex-start', pl: { md: 10, xs: 2 } }}>
            <Paper
              elevation={3}
              sx={{
                p: 4,
                width: '100%',
                maxWidth: 440,
                borderRadius: 2,
                bgcolor: 'background.paper',
              }}
            >

              <Box sx={{ textAlign: 'center', mb: 5 }}>
                <Box component="img" src="/BizTradeCloud.png" alt="BizTrade Cloud logo" sx={{ width: 100, mx: 'auto', mb: 0 }} />
                <Typography variant="h5" sx={{ color: 'primary.main', fontWeight: 'bold', mb: 0.5 }}>
                  BizTrade Cloud
                </Typography>
              </Box>

              {error && (
                <Alert severity="error" sx={{ mb: 2 }}>
                  {error}
                </Alert>
              )}

              <Formik
                initialValues={{ email: '', password: '' }}
                validationSchema={validationSchema}
                onSubmit={handleSubmit}
              >
                {({ values, errors, touched, handleChange, handleBlur, isSubmitting }) => (
                  <Form>
                    <Box mb={3}>
                      <TextField
                        fullWidth
                        name="email"
                        label="Email Address"
                        variant="outlined"
                        value={values.email}
                        onChange={handleChange}
                        onBlur={handleBlur}
                        error={touched.email && Boolean(errors.email)}
                        helperText={touched.email && errors.email}
                        InputProps={{
                          startAdornment: (
                            <InputAdornment position="start">
                              <Email color="action" />
                            </InputAdornment>
                          ),
                        }}
                      />
                    </Box>

                    <Box mb={3}>
                      <TextField
                        fullWidth
                        name="password"
                        label="Password"
                        type={showPassword ? 'text' : 'password'}
                        variant="outlined"
                        value={values.password}
                        onChange={handleChange}
                        onBlur={handleBlur}
                        error={touched.password && Boolean(errors.password)}
                        helperText={touched.password && errors.password}
                        InputProps={{
                          startAdornment: (
                            <InputAdornment position="start">
                              <Lock color="action" />
                            </InputAdornment>
                          ),
                          endAdornment: (
                            <InputAdornment position="end">
                              <IconButton onClick={() => setShowPassword(!showPassword)} edge="end">
                                {showPassword ? <VisibilityOff /> : <Visibility />}
                              </IconButton>
                            </InputAdornment>
                          ),
                        }}
                      />
                    </Box>

                    <Button
                      type="submit"
                      fullWidth
                      variant="contained"
                      size="large"
                      disabled={isSubmitting}
                      sx={{
                        bgcolor: 'primary.main',
                        '&:hover': { bgcolor: 'primary.dark' },
                        py: 1.5,
                        mb: 2,
                      }}
                    >
                      {isSubmitting ? <CircularProgress size={24} color="inherit" /> : 'Login'}
                    </Button>

                    <Box textAlign="center">
                      <Typography variant="body2" color="textSecondary">
                        © 2025 BizTrade Cloud - V 2.0.0
                      </Typography>
                    </Box>
                  </Form>
                )}
              </Formik>
            </Paper>
          </Box>
        </Grid>
      </Grid>
    </Container>
  );
}

export default Login;