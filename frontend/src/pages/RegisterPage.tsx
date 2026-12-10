import {
  BankOutlined,
  CheckCircleOutlined,
  IdcardOutlined,
  LockOutlined,
  PhoneOutlined,
  SafetyCertificateOutlined,
  UserOutlined,
} from '@ant-design/icons';
import {
  Alert,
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
import type { RegisterPayload } from '../types/api';

const { Title, Text, Paragraph } = Typography;

const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

interface RegisterFormValues extends RegisterPayload {
  confirmPassword: string;
}

export function RegisterPage() {
  const [form] = Form.useForm<RegisterFormValues>();
  const [submitting, setSubmitting] = useState(false);
  const { register, user, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  if (isAuthenticated && user) {
    return (
      <Navigate
        to={user.role === 'RESIDENT' ? '/resident-portal' : '/dashboard'}
        replace
      />
    );
  }

  const handleFinish = async (values: RegisterFormValues) => {
    setSubmitting(true);
    try {
      const payload: RegisterPayload = {
        username: values.username.trim(),
        password: values.password,
        fullName: values.fullName.trim(),
        phone: values.phone?.trim() || undefined,
      };
      await register(payload);
      message.success(
        'Đăng ký tài khoản cư dân thành công! Vui lòng đăng nhập.',
      );
      navigate('/login');
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Row style={{ minHeight: '100vh', background: '#FFFFFF' }}>
      {/* Cột trái: Giới thiệu Cổng khách thuê (ẩn trên màn hình nhỏ < md) */}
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
                Cổng Thông tin Khách thuê v3.0
              </Text>
            </div>
          </Space>
        </div>

        <div style={{ position: 'relative', zIndex: 1, maxWidth: 500 }}>
          <Tag
            variant="filled"
            style={{
              background: 'rgba(16, 185, 129, 0.24)',
              color: '#A7F3D0',
              marginBottom: 16,
              padding: '4px 12px',
              borderRadius: 999,
              fontWeight: 600,
            }}
          >
            Dành riêng cho Khách thuê phòng
          </Tag>
          <Title
            level={1}
            style={{
              color: '#FFFFFF',
              marginTop: 0,
              marginBottom: 16,
              fontWeight: 700,
              fontSize: 32,
              lineHeight: 1.25,
            }}
          >
            Tạo tài khoản Khách thuê BlueMoon
          </Title>
          <Paragraph
            style={{
              color: 'rgba(226, 232, 240, 0.88)',
              fontSize: 15,
              lineHeight: 1.65,
              marginBottom: 24,
            }}
          >
            Sau khi đăng ký, bạn hãy cung cấp tên đăng nhập cho Chủ nhà để liên
            kết tài khoản với phòng đang ở. Bạn có thể xem chi tiết hóa đơn điện
            nước, lịch sử thanh toán và danh sách thành viên trong phòng ngay trên
            điện thoại.
          </Paragraph>

          <Space orientation="vertical" size={12}>
            <Space size={10}>
              <CheckCircleOutlined style={{ color: '#34D399' }} />
              <Text style={{ color: '#E2E8F0', fontSize: 14 }}>
                Xem hóa đơn hàng tháng &amp; chỉ số điện nước minh bạch
              </Text>
            </Space>
            <Space size={10}>
              <CheckCircleOutlined style={{ color: '#34D399' }} />
              <Text style={{ color: '#E2E8F0', fontSize: 14 }}>
                Tra cứu lịch sử đóng tiền các kỳ trước mọi lúc mọi nơi
              </Text>
            </Space>
            <Space size={10}>
              <SafetyCertificateOutlined style={{ color: '#93C5FD' }} />
              <Text style={{ color: '#E2E8F0', fontSize: 14 }}>
                Tự đổi mật khẩu bảo mật ngay trong Cổng khách thuê
              </Text>
            </Space>
          </Space>
        </div>

        <div style={{ position: 'relative', zIndex: 1 }}>
          <Text style={{ color: '#94A3B8', fontSize: 12 }}>
            © 2026 BlueMoon Residence Management
          </Text>
        </div>
      </Col>

      {/* Cột phải: Form đăng ký tài khoản khách thuê */}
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
        <div style={{ width: '100%', maxWidth: 440 }}>
          <div style={{ marginBottom: 20 }}>
            <Title
              level={2}
              style={{
                margin: 0,
                color: '#0F172A',
                fontWeight: 700,
                fontSize: 24,
              }}
            >
              Đăng ký tài khoản Cư dân
            </Title>
            <Text type="secondary" style={{ fontSize: 14 }}>
              Điền thông tin cá nhân để khởi tạo tài khoản tra cứu căn hộ BlueMoon
            </Text>
          </div>

          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 16 }}
            title="Quy tắc đặt mật khẩu an toàn"
            description={
              <Text style={{ fontSize: 12 }}>
                Tối thiểu <strong>8 ký tự</strong>, phải có ít nhất{' '}
                <strong>1 chữ hoa</strong>, <strong>1 chữ thường</strong> và{' '}
                <strong>1 chữ số</strong> (VD: <Text code>Resident@123</Text>).
              </Text>
            }
          />

          <Form<RegisterFormValues>
            form={form}
            layout="vertical"
            onFinish={handleFinish}
            size="large"
            requiredMark={false}
          >
            <Form.Item
              label="Họ và tên"
              name="fullName"
              rules={[
                { required: true, message: 'Vui lòng nhập họ và tên' },
                {
                  whitespace: true,
                  message: 'Họ và tên không được để trống',
                },
              ]}
            >
              <Input
                prefix={<IdcardOutlined style={{ color: '#64748B' }} />}
                placeholder="Ví dụ: Nguyễn Minh Anh"
              />
            </Form.Item>

            <Row gutter={12}>
              <Col xs={24} sm={12}>
                <Form.Item
                  label="Tên đăng nhập"
                  name="username"
                  rules={[
                    { required: true, message: 'Vui lòng nhập tên đăng nhập' },
                    { min: 3, message: 'Tối thiểu 3 ký tự' },
                    { max: 50, message: 'Tối đa 50 ký tự' },
                  ]}
                >
                  <Input
                    prefix={<UserOutlined style={{ color: '#64748B' }} />}
                    placeholder="VD: minhan_p102"
                    autoComplete="username"
                  />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item
                  label="Số điện thoại"
                  name="phone"
                  rules={[
                    {
                      pattern: /^0\d{9,10}$/,
                      message: 'SĐT 10–11 số, bắt đầu bằng 0',
                    },
                  ]}
                >
                  <Input
                    prefix={<PhoneOutlined style={{ color: '#64748B' }} />}
                    placeholder="VD: 0912345678"
                    maxLength={11}
                  />
                </Form.Item>
              </Col>
            </Row>

            <Form.Item
              label="Mật khẩu"
              name="password"
              rules={[
                { required: true, message: 'Vui lòng nhập mật khẩu' },
                {
                  pattern: STRONG_PASSWORD_REGEX,
                  message:
                    'Mật khẩu tối thiểu 8 ký tự, gồm chữ hoa, chữ thường và chữ số',
                },
              ]}
            >
              <Input.Password
                prefix={<LockOutlined style={{ color: '#64748B' }} />}
                placeholder="Tối thiểu 8 ký tự (Hoa, thường, số)"
                autoComplete="new-password"
              />
            </Form.Item>

            <Form.Item
              label="Xác nhận mật khẩu"
              name="confirmPassword"
              dependencies={['password']}
              rules={[
                { required: true, message: 'Vui lòng nhập lại mật khẩu' },
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    if (!value || getFieldValue('password') === value) {
                      return Promise.resolve();
                    }
                    return Promise.reject(
                      new Error('Mật khẩu xác nhận không khớp'),
                    );
                  },
                }),
              ]}
            >
              <Input.Password
                prefix={<LockOutlined style={{ color: '#64748B' }} />}
                placeholder="Nhập lại mật khẩu"
                autoComplete="new-password"
              />
            </Form.Item>

            <Form.Item style={{ marginTop: 18, marginBottom: 14 }}>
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
                Đăng ký tài khoản
              </Button>
            </Form.Item>
          </Form>

          <div style={{ textAlign: 'center' }}>
            <Text type="secondary">Đã có tài khoản? </Text>
            <Link to="/login" style={{ fontWeight: 600, color: '#1E3A8A' }}>
              Quay lại đăng nhập
            </Link>
          </div>
        </div>
      </Col>
    </Row>
  );
}
