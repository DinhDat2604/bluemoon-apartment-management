import {
  BankOutlined,
  IdcardOutlined,
  LockOutlined,
  PhoneOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Button, Card, Form, Input, Select, Typography, message } from 'antd';
import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { RegisterPayload } from '../types/api';

const { Title, Text } = Typography;

export function RegisterPage() {
  const [form] = Form.useForm<RegisterPayload>();
  const [submitting, setSubmitting] = useState(false);
  const { register, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handleFinish = async (values: RegisterPayload) => {
    setSubmitting(true);
    try {
      await register(values);
      message.success('Đăng ký tài khoản thành công! Vui lòng đăng nhập.');
      navigate('/login');
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        background:
          'linear-gradient(135deg, #0f294a 0%, #1e3a8a 55%, #1d4ed8 100%)',
      }}
    >
      <Card
        style={{
          width: '100%',
          maxWidth: 460,
          borderRadius: 16,
          boxShadow: '0 20px 45px rgba(15, 41, 74, 0.35)',
          border: 'none',
        }}
        styles={{ body: { padding: '32px 32px' } }}
      >
        <div style={{ textAlign: 'center', marginBottom: 22 }}>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 14,
              background: 'linear-gradient(135deg, #0f294a, #1e3a8a)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 12,
              boxShadow: '0 8px 18px rgba(30, 58, 138, 0.3)',
            }}
          >
            <BankOutlined style={{ fontSize: 26, color: '#ffffff' }} />
          </div>
          <Title
            level={3}
            style={{ margin: 0, color: '#0f294a', fontWeight: 700 }}
          >
            Đăng ký tài khoản BQT
          </Title>
          <Text type="secondary" style={{ fontSize: 14 }}>
            Chung cư BlueMoon — Hệ thống Quản lý Cư dân & Thu phí
          </Text>
        </div>

        <Form<RegisterPayload>
          form={form}
          layout="vertical"
          onFinish={handleFinish}
          initialValues={{ role: 'STAFF_BQT' }}
          size="large"
          requiredMark={false}
        >
          <Form.Item
            label="Tên đăng nhập"
            name="username"
            rules={[
              { required: true, message: 'Vui lòng nhập tên đăng nhập' },
              { min: 3, message: 'Tên đăng nhập phải có ít nhất 3 ký tự' },
              { max: 50, message: 'Tên đăng nhập tối đa 50 ký tự' },
            ]}
          >
            <Input
              prefix={<UserOutlined style={{ color: '#64748b' }} />}
              placeholder="Ví dụ: thungan02"
            />
          </Form.Item>

          <Form.Item
            label="Mật khẩu"
            name="password"
            rules={[
              { required: true, message: 'Vui lòng nhập mật khẩu' },
              { min: 6, message: 'Mật khẩu phải có ít nhất 6 ký tự' },
            ]}
          >
            <Input.Password
              prefix={<LockOutlined style={{ color: '#64748b' }} />}
              placeholder="Tối thiểu 6 ký tự"
            />
          </Form.Item>

          <Form.Item
            label="Họ và tên"
            name="fullName"
            rules={[{ required: true, message: 'Vui lòng nhập họ và tên' }]}
          >
            <Input
              prefix={<IdcardOutlined style={{ color: '#64748b' }} />}
              placeholder="Ví dụ: Nguyễn Văn B"
            />
          </Form.Item>

          <Form.Item
            label="Số điện thoại"
            name="phone"
            rules={[
              { required: true, message: 'Vui lòng nhập số điện thoại' },
            ]}
          >
            <Input
              prefix={<PhoneOutlined style={{ color: '#64748b' }} />}
              placeholder="Ví dụ: 0912345678"
            />
          </Form.Item>

          <Form.Item label="Vai trò Ban quản trị" name="role">
            <Select
              options={[
                { value: 'STAFF_BQT', label: 'Cán bộ thu phí (STAFF_BQT)' },
                { value: 'ADMIN_BQT', label: 'Trưởng Ban quản trị (ADMIN_BQT)' },
              ]}
            />
          </Form.Item>

          <Form.Item style={{ marginTop: 20, marginBottom: 14 }}>
            <Button
              type="primary"
              htmlType="submit"
              block
              loading={submitting}
              style={{
                height: 44,
                fontWeight: 600,
                background: '#1e3a8a',
              }}
            >
              Đăng ký
            </Button>
          </Form.Item>
        </Form>

        <div style={{ textAlign: 'center' }}>
          <Text type="secondary">Đã có tài khoản? </Text>
          <Link to="/login" style={{ fontWeight: 600, color: '#1e3a8a' }}>
            Quay lại đăng nhập
          </Link>
        </div>
      </Card>
    </div>
  );
}
