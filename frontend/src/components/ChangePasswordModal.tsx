import { LockOutlined, SafetyCertificateOutlined } from '@ant-design/icons';
import { Alert, Form, Input, Modal, Space, Typography, message } from 'antd';
import { useState } from 'react';
import axiosClient from '../api/axiosClient';
import type { PostChangePasswordPayload } from '../types/api';

const { Text } = Typography;

const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

interface ChangePasswordFormValues extends PostChangePasswordPayload {
  confirmPassword: string;
}

interface ChangePasswordModalProps {
  open: boolean;
  onClose: () => void;
}

export function ChangePasswordModal({
  open,
  onClose,
}: ChangePasswordModalProps) {
  const [form] = Form.useForm<ChangePasswordFormValues>();
  const [submitting, setSubmitting] = useState(false);

  const handleFinish = async (values: ChangePasswordFormValues) => {
    setSubmitting(true);
    try {
      await axiosClient.post<{ message: string }>('/auth/change-password', {
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      message.success('Đổi mật khẩu thành công!');
      form.resetFields();
      onClose();
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = () => {
    form.resetFields();
    onClose();
  };

  return (
    <Modal
      title={
        <Space>
          <SafetyCertificateOutlined style={{ color: '#1E3A8A' }} />
          <span>Đổi mật khẩu tài khoản</span>
        </Space>
      }
      open={open}
      onCancel={handleCancel}
      onOk={() => form.submit()}
      okText="Cập nhật mật khẩu"
      cancelText="Hủy"
      confirmLoading={submitting}
      destroyOnHidden
    >
      <Space
        orientation="vertical"
        size={14}
        style={{ width: '100%', marginTop: 8 }}
      >
        <Alert
          type="info"
          showIcon
          title="Quy tắc bảo mật mật khẩu mới"
          description={
            <Text style={{ fontSize: 12 }}>
              Mật khẩu mới phải có <strong>ít nhất 8 ký tự</strong>, bao gồm ít
              nhất <strong>1 chữ hoa (A–Z)</strong>,{' '}
              <strong>1 chữ thường (a–z)</strong> và{' '}
              <strong>1 chữ số (0–9)</strong>.
            </Text>
          }
        />

        <Form<ChangePasswordFormValues>
          form={form}
          layout="vertical"
          onFinish={handleFinish}
          requiredMark={false}
        >
          <Form.Item
            label="Mật khẩu hiện tại"
            name="currentPassword"
            rules={[
              { required: true, message: 'Vui lòng nhập mật khẩu hiện tại' },
            ]}
          >
            <Input.Password
              prefix={<LockOutlined style={{ color: '#64748B' }} />}
              placeholder="Nhập mật khẩu hiện tại"
              autoComplete="current-password"
            />
          </Form.Item>

          <Form.Item
            label="Mật khẩu mới"
            name="newPassword"
            rules={[
              { required: true, message: 'Vui lòng nhập mật khẩu mới' },
              {
                pattern: STRONG_PASSWORD_REGEX,
                message:
                  'Mật khẩu phải tối thiểu 8 ký tự, gồm chữ hoa, chữ thường và chữ số',
              },
            ]}
          >
            <Input.Password
              prefix={<LockOutlined style={{ color: '#64748B' }} />}
              placeholder="VD: MatKhau@2026"
              autoComplete="new-password"
            />
          </Form.Item>

          <Form.Item
            label="Xác nhận mật khẩu mới"
            name="confirmPassword"
            dependencies={['newPassword']}
            rules={[
              { required: true, message: 'Vui lòng xác nhận mật khẩu mới' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('newPassword') === value) {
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
              placeholder="Nhập lại mật khẩu mới"
              autoComplete="new-password"
            />
          </Form.Item>
        </Form>
      </Space>
    </Modal>
  );
}
