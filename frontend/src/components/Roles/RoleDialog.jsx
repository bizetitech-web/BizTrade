import React from 'react';
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Box, TextField, Switch, FormControlLabel } from '@mui/material';
import { Formik, Form, Field } from 'formik';
import * as Yup from 'yup';
import axios from 'axios';

const schema = Yup.object().shape({
  name: Yup.string().matches(/^[A-Za-z0-9_]{3,50}$/, 'Invalid role name').required('Required'),
  description: Yup.string().max(250)
});

export default function RoleDialog({ open, onClose, role }) {
  const isEdit = Boolean(role);

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{isEdit ? 'Edit Role' : 'Create Role'}</DialogTitle>
      <Formik initialValues={{ name: role?.name || '', description: role?.description || '', is_active: role?.is_active ?? true }} validationSchema={schema} onSubmit={async (values, { setSubmitting }) => {
        let success = false;
        try {
          if (isEdit) {
            await axios.put(`/api/roles/${role.id}`, values);
          } else {
            await axios.post('/api/roles', values);
          }
          success = true;
        } catch (err) {
          console.error('Role save error', err);
          alert(err?.response?.data?.error || 'Failed to save role');
        } finally {
          setSubmitting(false);
          if (success) onClose();
        }
      }}>
        {({ values, handleChange, isSubmitting, errors, touched }) => (
          <Form>
            <DialogContent>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <TextField
                  name="name"
                  label="Role Name"
                  value={values.name}
                  onChange={handleChange}
                  disabled={role?.is_system_role}
                  fullWidth
                  error={Boolean(touched.name && errors.name)}
                  helperText={touched.name && errors.name}
                />
                <TextField
                  name="description"
                  label="Description"
                  value={values.description}
                  onChange={handleChange}
                  fullWidth
                  multiline
                  rows={3}
                  error={Boolean(touched.description && errors.description)}
                  helperText={touched.description && errors.description}
                />
                <FormControlLabel control={<Switch checked={values.is_active} onChange={(e) => handleChange({ target: { name: 'is_active', value: e.target.checked } })} />} label="Active" />
              </Box>
            </DialogContent>
            <DialogActions>
              <Button onClick={onClose} disabled={isSubmitting}>Cancel</Button>
              <Button type="submit" variant="contained" disabled={isSubmitting}>{isEdit ? 'Save' : 'Create'}</Button>
            </DialogActions>
          </Form>
        )}
      </Formik>
    </Dialog>
  );
}
