import {
  BankOutlined,
  LockOutlined,
  ThunderboltOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Button, Card, Form, Input, Typography, message } from 'antd';
import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { LoginPayload } from '../types/api';

const { Title, Text } = Typography;

export function LoginPage() {
  const [form] = Form.useForm<LoginPayload>();
  const [submitting, setSubmitting] = useState(false);
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handleFinish = async (values: LoginPayload) => {
    setSubmitting(true);
    try {
      await login(values.username, values.password);
      message.success('Đăng nhập thành công!');
      navigate('/', { replace: true });
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickFill = () => {
    form.setFieldsValue({
      username: 'admin',
      password: '123456',
    });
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
        position: 'relative',
      }}
    >
      <Card
        style={{
          width: '100%',
          maxWidth: 440,
          borderRadius: 16,
          boxShadow: '0 20px 45px rgba(15, 41, 74, 0.35)',
          border: 'none',
        }}
        styles={{ body: { padding: '36px 32px' } }}
      >
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 14,
              background: 'linear-gradient(135deg, #0f294a, #1e3a8a)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 14,
              boxShadow: '0 8px 18px rgba(30, 58, 138, 0.3)',
            }}
          >
            <BankOutlined style={{ fontSize: 28, color: '#ffffff' }} />
          </div>
          <Title
            level={3}
            style={{ margin: 0, color: '#0f294a', fontWeight: 700 }}
          >
            Chung cư BlueMoon
          </Title>
          <Text type="secondary" style={{ fontSize: 14 }}>
            Hệ thống Quản lý Cư dân & Thu phí
          </Text>
        </div>

        <Form<LoginPayload>
          form={form}
          layout="vertical"
          onFinish={handleFinish}
          size="large"
          requiredMark={false}
        >
          <Form.Item
            label="Tên đăng nhập"
            name="username"
            rules={[
              { required: true, message: 'Vui lòng nhập tên đăng nhập' },
            ]}
          >
            <Input
              prefix={<UserOutlined style={{ color: '#64748b' }} />}
              placeholder="Nhập tên đăng nhập"
              autoComplete="username"
            />
          </Form.Item>

          <Form.Item
            label="Mật khẩu"
            name="password"
            rules={[{ required: true, message: 'Vui lòng nhập mật khẩu' }]}
          >
            <Input.Password
              prefix={<LockOutlined style={{ color: '#64748b' }} />}
              placeholder="Nhập mật khẩu"
              autoComplete="current-password"
            />
          </Form.Item>

          <Form.Item style={{ marginTop: 24, marginBottom: 14 }}>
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
              Đăng nhập
            </Button>
          </Form.Item>
        </Form>

        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <Text type="secondary">Chưa có tài khoản BQT? </Text>
          <Link to="/register" style={{ fontWeight: 600, color: '#1e3a8a' }}>
            Đăng ký ngay
          </Link>
        </div>

        <div
          style={{
            background: '#f8fafc',
            border: '1px dashed #cbd5e1',
            borderRadius: 10,
            padding: '10px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div>
            <Text style={{ fontSize: 12, color: '#475569', display: 'block' }}>
              Tài khoản demo:
            </Text>
            <Text strong style={{ fontSize: 13, color: '#0f294a' }}>
              admin / 123456
            </Text>
          </div>
          <Button
            size="small"
            icon={<ThunderboltOutlined />}
            onClick={handleQuickFill}
            style={{
              borderColor: '#1e3a8a',
              color: '#1e3a8a',
              fontWeight: 500,
            }}
          >
            Điền nhanh
          </Button>
        </div>
      </Card>
    </div>
  );
}
