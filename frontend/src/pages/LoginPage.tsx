import {
  ApartmentOutlined,
  BankOutlined,
  CheckCircleOutlined,
  DollarOutlined,
  LockOutlined,
  SafetyCertificateOutlined,
  TeamOutlined,
  ThunderboltOutlined,
  UserOutlined,
} from '@ant-design/icons';
import {
  Button,
  Col,
  Form,
  Input,
  Row,
  Space,
  Tag,
  Typography,
  message,
} from 'antd';
import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { LoginPayload } from '../types/api';

const { Title, Text, Paragraph } = Typography;

const HIGHLIGHTS = [
  {
    icon: <ApartmentOutlined style={{ fontSize: 20, color: '#93C5FD' }} />,
    title: 'Quản lý Căn hộ & Sơ đồ 30 Tầng',
    desc: 'Theo dõi trạng thái trống, chính chủ, cho thuê trên 30 tầng và hồ sơ hộ gia đình.',
  },
  {
    icon: <DollarOutlined style={{ fontSize: 20, color: '#FCD34D' }} />,
    title: 'Hóa đơn Phí Quản lý & Điện Nước',
    desc: 'Tự động tính phí theo diện tích m², chốt công tơ và xuất biên lai PDF / ảnh PNG.',
  },
  {
    icon: <TeamOutlined style={{ fontSize: 20, color: '#6EE7B7' }} />,
    title: 'Cổng Thông tin Di động Cư dân',
    desc: 'Cư dân tra cứu căn hộ, nhân khẩu trong hộ, chỉ số công tơ và hóa đơn mọi lúc.',
  },
];

export function LoginPage() {
  const [form] = Form.useForm<LoginPayload>();
  const [submitting, setSubmitting] = useState(false);
  const { login, user, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  if (isAuthenticated && user) {
    return (
      <Navigate
        to={user.role === 'RESIDENT' ? '/resident-portal' : '/dashboard'}
        replace
      />
    );
  }

  const handleFinish = async (values: LoginPayload) => {
    setSubmitting(true);
    try {
      const loggedUser = await login(values.username.trim(), values.password);
      message.success('Đăng nhập thành công!');
      navigate(
        loggedUser.role === 'RESIDENT' ? '/resident-portal' : '/dashboard',
        { replace: true },
      );
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickFill = (username: string, password: string) => {
    form.setFieldsValue({ username, password });
  };

  return (
    <Row style={{ minHeight: '100vh', background: '#FFFFFF' }}>
      {/* Cột trái: Giới thiệu hệ thống (ẩn trên màn hình nhỏ < md) */}
      <Col
        xs={0}
        md={12}
        lg={13}
        style={{
          background: 'linear-gradient(135deg, #0F172A 0%, #1E3A8A 100%)',
          color: '#FFFFFF',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '48px 56px',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: -120,
            right: -120,
            width: 360,
            height: 360,
            borderRadius: '50%',
            background: 'rgba(37, 99, 235, 0.18)',
            pointerEvents: 'none',
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: -140,
            left: -80,
            width: 320,
            height: 320,
            borderRadius: '50%',
            background: 'rgba(147, 197, 253, 0.08)',
            pointerEvents: 'none',
          }}
        />

        <div style={{ position: 'relative', zIndex: 1 }}>
          <Space size={12} align="center">
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: 'rgba(255, 255, 255, 0.14)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <BankOutlined style={{ fontSize: 22, color: '#FFFFFF' }} />
            </div>
            <div>
              <Text
                strong
                style={{
                  color: '#FFFFFF',
                  fontSize: 18,
                  display: 'block',
                  lineHeight: 1.2,
                }}
              >
                BlueMoon
              </Text>
              <Text style={{ color: '#93C5FD', fontSize: 12 }}>
                Residence Management v3.0
              </Text>
            </div>
          </Space>
        </div>

        <div style={{ position: 'relative', zIndex: 1, maxWidth: 520 }}>
          <Tag
            variant="filled"
            style={{
              background: 'rgba(37, 99, 235, 0.3)',
              color: '#BFDBFE',
              marginBottom: 16,
              padding: '4px 12px',
              borderRadius: 999,
              fontWeight: 600,
            }}
          >
            Nền tảng Quản trị Chung cư BlueMoon 30 Tầng
          </Tag>
          <Title
            level={1}
            style={{
              color: '#FFFFFF',
              marginTop: 0,
              marginBottom: 16,
              fontWeight: 700,
              fontSize: 34,
              lineHeight: 1.25,
            }}
          >
            BlueMoon Residence Management v3.0
          </Title>
          <Paragraph
            style={{
              color: 'rgba(226, 232, 240, 0.88)',
              fontSize: 15,
              lineHeight: 1.65,
              marginBottom: 32,
            }}
          >
            Hệ thống quản lý tập trung cho Ban Quản Trị và Cổng tra cứu tiện
            lợi cho Cư dân: minh bạch phí quản lý theo m², chỉ số điện nước, quản
            lý hộ gia đình và công nợ từng căn hộ.
          </Paragraph>

          <Space orientation="vertical" size={18} style={{ width: '100%' }}>
            {HIGHLIGHTS.map((item) => (
              <div
                key={item.title}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 14,
                  padding: '14px 16px',
                  borderRadius: 12,
                  background: 'rgba(255, 255, 255, 0.06)',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                }}
              >
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 10,
                    background: 'rgba(255, 255, 255, 0.08)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {item.icon}
                </div>
                <div>
                  <Text
                    strong
                    style={{
                      color: '#FFFFFF',
                      fontSize: 14,
                      display: 'block',
                      marginBottom: 2,
                    }}
                  >
                    {item.title}
                  </Text>
                  <Text
                    style={{
                      color: 'rgba(203, 213, 225, 0.85)',
                      fontSize: 13,
                    }}
                  >
                    {item.desc}
                  </Text>
                </div>
              </div>
            ))}
          </Space>
        </div>

        <div style={{ position: 'relative', zIndex: 1 }}>
          <Space size={16}>
            <Space size={6}>
              <CheckCircleOutlined style={{ color: '#34D399' }} />
              <Text style={{ color: '#CBD5E1', fontSize: 12 }}>
                Phân quyền RBAC 3 vai trò
              </Text>
            </Space>
            <Space size={6}>
              <SafetyCertificateOutlined style={{ color: '#93C5FD' }} />
              <Text style={{ color: '#CBD5E1', fontSize: 12 }}>
                Bảo mật JWT &amp; Audit Log
              </Text>
            </Space>
          </Space>
        </div>
      </Col>

      {/* Cột phải: Form đăng nhập nền trắng sạch */}
      <Col
        xs={24}
        md={12}
        lg={11}
        style={{
          background: '#FFFFFF',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '32px 24px',
        }}
      >
        <div style={{ width: '100%', maxWidth: 420 }}>
          <div style={{ marginBottom: 28 }}>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 12,
                background: 'linear-gradient(135deg, #0F172A 0%, #1E3A8A 100%)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 16,
                boxShadow: '0 8px 18px rgba(30, 58, 138, 0.22)',
              }}
            >
              <BankOutlined style={{ fontSize: 24, color: '#FFFFFF' }} />
            </div>
            <Title
              level={2}
              style={{
                margin: 0,
                color: '#0F172A',
                fontWeight: 700,
                fontSize: 26,
              }}
            >
              Đăng nhập hệ thống
            </Title>
            <Text type="secondary" style={{ fontSize: 14 }}>
              BlueMoon Tower — Cổng Ban Quản Trị &amp; Cư dân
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
                prefix={<UserOutlined style={{ color: '#64748B' }} />}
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
                prefix={<LockOutlined style={{ color: '#64748B' }} />}
                placeholder="Nhập mật khẩu"
                autoComplete="current-password"
              />
            </Form.Item>

            <Form.Item style={{ marginTop: 24, marginBottom: 16 }}>
              <Button
                type="primary"
                htmlType="submit"
                block
                loading={submitting}
                style={{
                  height: 44,
                  fontWeight: 600,
                }}
              >
                Đăng nhập
              </Button>
            </Form.Item>
          </Form>

          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <Text type="secondary">Bạn là cư dân mới? </Text>
            <Link to="/register" style={{ fontWeight: 600, color: '#1E3A8A' }}>
              Đăng ký tài khoản cư dân
            </Link>
          </div>

          <div
            style={{
              background: '#F8FAFC',
              border: '1px solid #E2E8F0',
              borderRadius: 12,
              padding: '14px 16px',
            }}
          >
            <Text
              type="secondary"
              style={{
                fontSize: 12,
                display: 'block',
                marginBottom: 10,
                fontWeight: 500,
              }}
            >
              Điền nhanh tài khoản mẫu để kiểm thử phân quyền:
            </Text>
            <Row gutter={10}>
              <Col span={12}>
                <Button
                  block
                  size="middle"
                  icon={<ThunderboltOutlined />}
                  onClick={() => handleQuickFill('admin', 'Admin@123')}
                  style={{
                    fontWeight: 500,
                    color: '#1E3A8A',
                    borderColor: '#CBD5E1',
                  }}
                >
                  Quản trị (admin)
                </Button>
              </Col>
              <Col span={12}>
                <Button
                  block
                  size="middle"
                  icon={<UserOutlined />}
                  onClick={() => handleQuickFill('resident1', 'Resident@123')}
                  style={{
                    fontWeight: 500,
                    color: '#059669',
                    borderColor: '#CBD5E1',
                  }}
                >
                  Cư dân (resident1)
                </Button>
              </Col>
            </Row>
            <Text
              type="secondary"
              style={{ fontSize: 11, display: 'block', marginTop: 8 }}
            >
              Ban Quản Trị: <Text code>admin / Admin@123</Text> · Cư dân:{' '}
              <Text code>resident1 / Resident@123</Text>
            </Text>
          </div>
        </div>
      </Col>
    </Row>
  );
}
