import {
  IdcardOutlined,
  LockOutlined,
  PhoneOutlined,
  SaveOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Button, Card, Col, Form, Input, Row, message } from 'antd';
import { useEffect, useState } from 'react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import type {
  ChangePasswordPayload,
  UpdateProfilePayload,
  UserProfile,
} from '../types/api';

interface ProfileFormValues {
  username: string;
  role: string;
  fullName: string;
  phone: string;
}

interface PasswordFormValues extends ChangePasswordPayload {
  confirmPassword: string;
}

export function ProfilePage() {
  const { user, refreshProfile } = useAuth();
  const [profileForm] = Form.useForm<ProfileFormValues>();
  const [passwordForm] = Form.useForm<PasswordFormValues>();
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (user) {
      profileForm.setFieldsValue({
        username: user.username,
        role:
          user.role === 'ADMIN_BQT'
            ? 'Trưởng Ban quản trị (ADMIN_BQT)'
            : 'Cán bộ thu phí (STAFF_BQT)',
        fullName: user.fullName,
        phone: user.phone,
      });
    }
  }, [user, profileForm]);

  const handleUpdateProfile = async (values: ProfileFormValues) => {
    setSavingProfile(true);
    try {
      const payload: UpdateProfilePayload = {
        fullName: values.fullName.trim(),
        phone: values.phone.trim(),
      };
      await axiosClient.put<UserProfile>('/auth/profile', payload);
      await refreshProfile();
      message.success('Cập nhật thông tin cá nhân thành công!');
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (values: PasswordFormValues) => {
    setSavingPassword(true);
    try {
      const payload: ChangePasswordPayload = {
        oldPassword: values.oldPassword,
        newPassword: values.newPassword,
      };
      await axiosClient.put<{ message: string }>('/auth/password', payload);
      message.success('Đổi mật khẩu thành công!');
      passwordForm.resetFields();
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <Row gutter={[24, 24]}>
      <Col xs={24} lg={12}>
        <Card
          title="Thông tin cá nhân"
          style={{
            borderRadius: 12,
            boxShadow: '0 2px 10px rgba(15, 41, 74, 0.05)',
          }}
        >
          <Form<ProfileFormValues>
            form={profileForm}
            layout="vertical"
            onFinish={handleUpdateProfile}
            requiredMark={false}
          >
            <Form.Item label="Tên đăng nhập" name="username">
              <Input prefix={<UserOutlined />} disabled />
            </Form.Item>

            <Form.Item label="Vai trò trong Ban quản trị" name="role">
              <Input prefix={<IdcardOutlined />} disabled />
            </Form.Item>

            <Form.Item
              label="Họ và tên"
              name="fullName"
              rules={[
                { required: true, message: 'Vui lòng nhập họ và tên' },
                { whitespace: true, message: 'Họ và tên không được để trống' },
              ]}
            >
              <Input
                prefix={<IdcardOutlined style={{ color: '#64748b' }} />}
                placeholder="Nhập họ và tên"
              />
            </Form.Item>

            <Form.Item
              label="Số điện thoại"
              name="phone"
              rules={[
                { required: true, message: 'Vui lòng nhập số điện thoại' },
                {
                  whitespace: true,
                  message: 'Số điện thoại không được để trống',
                },
              ]}
            >
              <Input
                prefix={<PhoneOutlined style={{ color: '#64748b' }} />}
                placeholder="Nhập số điện thoại"
              />
            </Form.Item>

            <Form.Item style={{ marginBottom: 0, marginTop: 20 }}>
              <Button
                type="primary"
                htmlType="submit"
                icon={<SaveOutlined />}
                loading={savingProfile}
              >
                Lưu thay đổi
              </Button>
            </Form.Item>
          </Form>
        </Card>
      </Col>

      <Col xs={24} lg={12}>
        <Card
          title="Đổi mật khẩu"
          style={{
            borderRadius: 12,
            boxShadow: '0 2px 10px rgba(15, 41, 74, 0.05)',
          }}
        >
          <Form<PasswordFormValues>
            form={passwordForm}
            layout="vertical"
            onFinish={handleChangePassword}
            requiredMark={false}
          >
            <Form.Item
              label="Mật khẩu hiện tại"
              name="oldPassword"
              rules={[
                { required: true, message: 'Vui lòng nhập mật khẩu hiện tại' },
              ]}
            >
              <Input.Password
                prefix={<LockOutlined style={{ color: '#64748b' }} />}
                placeholder="Nhập mật khẩu hiện tại"
              />
            </Form.Item>

            <Form.Item
              label="Mật khẩu mới"
              name="newPassword"
              rules={[
                { required: true, message: 'Vui lòng nhập mật khẩu mới' },
                { min: 6, message: 'Mật khẩu mới phải có ít nhất 6 ký tự' },
              ]}
            >
              <Input.Password
                prefix={<LockOutlined style={{ color: '#64748b' }} />}
                placeholder="Tối thiểu 6 ký tự"
              />
            </Form.Item>

            <Form.Item
              label="Xác nhận mật khẩu mới"
              name="confirmPassword"
              dependencies={['newPassword']}
              rules={[
                {
                  required: true,
                  message: 'Vui lòng nhập lại mật khẩu mới',
                },
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    if (!value || getFieldValue('newPassword') === value) {
                      return Promise.resolve();
                    }
                    return Promise.reject(
                      new Error('Mật khẩu xác nhận không khớp với mật khẩu mới'),
                    );
                  },
                }),
              ]}
            >
              <Input.Password
                prefix={<LockOutlined style={{ color: '#64748b' }} />}
                placeholder="Nhập lại mật khẩu mới"
              />
            </Form.Item>

            <Form.Item style={{ marginBottom: 0, marginTop: 20 }}>
              <Button
                type="primary"
                htmlType="submit"
                icon={<LockOutlined />}
                loading={savingPassword}
              >
                Cập nhật mật khẩu
              </Button>
            </Form.Item>
          </Form>
        </Card>
      </Col>
    </Row>
  );
}
