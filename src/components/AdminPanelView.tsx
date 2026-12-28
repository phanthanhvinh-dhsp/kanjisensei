import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  CheckCircle2,
  Database,
  Download,
  Eye,
  FileSpreadsheet,
  Flame,
  HardDrive,
  KeyRound,
  Lock,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  Unlock,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { JLPT_LEVELS, JLPT_META } from '../data';
import { analyzeLearnerProfile, getDateKey } from '../engine/analytics';
import {
  adminCreateUser,
  adminDeleteUser,
  adminInspectUserStore,
  adminUpdateUser,
  fetchAdminOverview,
} from '../engine/authClient';
import { useI18n } from '../i18n';
import { AdminOverviewData, AdminUserSummary, UserProfile, UserRole } from '../types/auth';
import { JlptLevel } from '../types/kanji';
import { LearnerStore } from '../types/tracking';
import { CustomSelect } from './CustomDropdown';

interface AdminPanelViewProps {
  currentUser: UserProfile;
  onUserCountChange?: (count: number) => void;
}

function formatDateTime(ts: number | null): string {
  if (!ts) return 'Chưa đăng nhập';
  return new Date(ts).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatShortDate(ts: number): string {
  return new Date(ts).toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({
  currentUser,
  onUserCountChange,
}) => {
  const { t, locale } = useI18n();
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Filters (hide system admin accounts by default into a separate hidden toggle)
  const [query, setQuery] = useState('');
  const [showHiddenAdmins, setShowHiddenAdmins] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'locked'>('all');

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newFullName, setNewFullName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('learner');
  const [newTargetJlpt, setNewTargetJlpt] = useState<JlptLevel>('N5');
  const [createErr, setCreateErr] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [resetTarget, setResetTarget] = useState<AdminUserSummary | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [resetErr, setResetErr] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<AdminUserSummary | null>(null);

  const [inspected, setInspected] = useState<{ user: UserProfile; store: LearnerStore } | null>(
    null
  );
  const [inspectLoading, setInspectLoading] = useState(false);

  const showToastMsg = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3800);
  };

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminOverview();
      setOverview(data);
      onUserCountChange?.(data.totalUsers);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu quản trị.');
    } finally {
      setLoading(false);
    }
  }, [onUserCountChange]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const filteredUsers = useMemo(() => {
    if (!overview) return [];
    const q = query.trim().toLowerCase();
    return overview.users.filter((u) => {
      if (showHiddenAdmins ? u.role !== 'admin' : u.role === 'admin') return false;
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.targetJlpt.toLowerCase().includes(q)
      );
    });
  }, [overview, query, showHiddenAdmins, statusFilter]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateErr(null);
    setCreating(true);
    try {
      await adminCreateUser({
        fullName: newFullName.trim(),
        username: newUsername.trim().toLowerCase(),
        email: newEmail.trim().toLowerCase(),
        password: newPassword,
        targetJlpt: newTargetJlpt,
        role: newRole,
      });
      setShowCreateModal(false);
      setNewFullName('');
      setNewUsername('');
      setNewEmail('');
      setNewPassword('');
      setNewRole('learner');
      setNewTargetJlpt('N5');
      showToastMsg('Đã tạo tài khoản mới thành công!');
      await loadOverview();
    } catch (err) {
      setCreateErr(err instanceof Error ? err.message : 'Không thể tạo tài khoản.');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleLock = async (user: AdminUserSummary) => {
    const nextStatus = user.status === 'active' ? 'locked' : 'active';
    try {
      await adminUpdateUser(user.id, { status: nextStatus });
      showToastMsg(
        nextStatus === 'locked'
          ? `Đã tạm khóa tài khoản @${user.username}.`
          : `Đã mở khóa tài khoản @${user.username}.`
      );
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Thao tác thất bại.');
    }
  };

  const handleToggleRole = async (user: AdminUserSummary) => {
    const nextRole: UserRole = user.role === 'admin' ? 'learner' : 'admin';
    try {
      await adminUpdateUser(user.id, { role: nextRole });
      showToastMsg(
        nextRole === 'admin'
          ? `Đã cấp quyền Quản trị cho @${user.username}.`
          : `Đã chuyển @${user.username} về vai trò Học viên.`
      );
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật quyền.');
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetErr(null);
    if (resetPasswordVal.length < 6) {
      setResetErr('Mật khẩu mới phải có ít nhất 6 ký tự.');
      return;
    }
    try {
      await adminUpdateUser(resetTarget.id, { newPassword: resetPasswordVal });
      showToastMsg(`Đã đặt lại mật khẩu cho @${resetTarget.username}.`);
      setResetTarget(null);
      setResetPasswordVal('');
    } catch (err) {
      setResetErr(err instanceof Error ? err.message : 'Không thể đặt lại mật khẩu.');
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteTarget) return;
    try {
      await adminDeleteUser(deleteTarget.id);
      showToastMsg(`Đã xóa tài khoản @${deleteTarget.username}.`);
      setDeleteTarget(null);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa tài khoản.');
      setDeleteTarget(null);
    }
  };

  const handleInspectUser = async (user: AdminUserSummary) => {
    setInspectLoading(true);
    try {
      const data = await adminInspectUserStore(user.id);
      setInspected(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải tiến độ học viên.');
    } finally {
      setInspectLoading(false);
    }
  };

  const handleExportCsv = () => {
    if (!overview) return;
    const headers = [
      'ID',
      'Username',
      'HoTen',
      'Email',
      'VaiTro',
      'TrangThai',
      'MucTieuJLPT',
      'NgayTao',
      'DangNhapGanNhat',
      'SoLanDangNhap',
      'DaHoc',
      'DaThuoc',
      'ChinhXacPct',
      'StreakNgay',
      'LoiSai',
    ];
    const rows = overview.users.map((u) => [
      u.id,
      u.username,
      `"${u.fullName.replace(/"/g, '""')}"`,
      u.email,
      u.role,
      u.status,
      u.targetJlpt,
      new Date(u.createdAt).toISOString(),
      u.lastLoginAt ? new Date(u.lastLoginAt).toISOString() : '',
      u.loginCount,
      u.metrics.studiedCount,
      u.metrics.masteredCount,
      u.metrics.accuracyPct,
      u.metrics.currentStreak,
      u.metrics.mistakesCount,
    ]);
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kanjisensei-users-${getDateKey()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    if (!overview) return;
    const blob = new Blob([JSON.stringify(overview, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kanjisensei-admin-report-${getDateKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const inspectedAnalytics = useMemo(
    () => (inspected ? analyzeLearnerProfile(inspected.store) : null),
    [inspected]
  );

  return (
    <div>
      {/* Header */}
      <div className="section-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <span className="pill status-mastered">
              <ShieldCheck size={12} /> {t('adminBadge')}
            </span>
            <span className="pill status-review">
              {overview?.storageMode === 'server' ? (
                <>
                  <Database size={12} /> Server DB (database.json)
                </>
              ) : (
                <>
                  <HardDrive size={12} /> Offline Local DB
                </>
              )}
            </span>
          </div>
          <h1 className="page-title">{t('adminTitle')}</h1>
          <p className="page-subtitle">{t('adminSub')}</p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadOverview} disabled={loading}>
            <RefreshCw size={15} /> {t('refresh')}
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportCsv} disabled={!overview}>
            <FileSpreadsheet size={15} /> {t('adminExportCsv')}
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportJson} disabled={!overview}>
            <Download size={15} /> {t('adminExportJson')}
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowCreateModal(true)}>
            <UserPlus size={15} /> {t('adminCreateBtn')}
          </button>
        </div>
      </div>

      {toast && (
        <div
          className="card-subtle"
          style={{
            marginBottom: 14,
            borderColor: 'var(--jade)',
            background: 'var(--jade-soft)',
            color: 'var(--jade)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontWeight: 700,
            fontSize: 13,
          }}
        >
          <CheckCircle2 size={16} />
          <span>{toast}</span>
        </div>
      )}

      {error && (
        <div className="auth-alert error" style={{ marginBottom: 14 }}>
          <AlertTriangle size={16} />
          <span>{error}</span>
        </div>
      )}

      {loading && !overview ? (
        <div className="card" style={{ textAlign: 'center', padding: 48, color: 'var(--text-muted)' }}>
          Đang tải thống kê tài khoản hệ thống...
        </div>
      ) : overview ? (
        <>
          {/* 4 Main KPI Cards */}
          <div className="kpi-grid" style={{ marginBottom: 20 }}>
            <div className="kpi-card" style={{ borderLeft: '4px solid var(--accent)' }}>
              <div className="kpi-label">
                <Users size={15} color="var(--accent)" /> {t('adminKpiTotal')}
              </div>
              <div className="kpi-value" data-testid="admin-total-users">
                {overview.totalUsers}
              </div>
              <div className="kpi-sub">
                {overview.learnersCount} {t('adminRoleLearner')} · {overview.adminsCount} {t('adminRoleAdmin')} · +{overview.newLast7DaysCount} (7d)
              </div>
            </div>

            <div className="kpi-card" style={{ borderLeft: '4px solid var(--jade)' }}>
              <div className="kpi-label">
                <UserCheck size={15} color="var(--jade)" /> {t('adminKpiStatus')}
              </div>
              <div className="kpi-value">{overview.activeUsersCount}</div>
              <div className="kpi-sub">
                {t('adminStatusActive')} · {overview.lockedUsersCount} {t('adminStatusLocked')}
              </div>
            </div>

            <div className="kpi-card" style={{ borderLeft: '4px solid var(--indigo)' }}>
              <div className="kpi-label">
                <Activity size={15} color="var(--indigo)" /> {t('adminKpiToday')}
              </div>
              <div className="kpi-value">{overview.activeTodayCount}</div>
              <div className="kpi-sub">{t('todayTitle')}</div>
            </div>

            <div className="kpi-card" style={{ borderLeft: '4px solid var(--amber)' }}>
              <div className="kpi-label">
                <Award size={15} color="var(--amber)" /> {t('adminKpiMastered')}
              </div>
              <div className="kpi-value">{overview.totalMasteredAcrossSystem}</div>
              <div className="kpi-sub">
                {t('statMastered')} · {overview.totalReviewsAcrossSystem.toLocaleString(locale)}
              </div>
            </div>
          </div>

          {/* JLPT Goal Distribution Bar */}
          <div className="card" style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
              <strong style={{ fontSize: 14.5 }}>{t('adminGoalDist')}</strong>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {formatDateTime(overview.generatedAt)}
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 10 }}>
              {JLPT_LEVELS.map((lvl) => {
                const count = overview.targetJlptDistribution[lvl] || 0;
                const pct = overview.totalUsers > 0 ? Math.round((count / overview.totalUsers) * 100) : 0;
                const meta = JLPT_META[lvl];
                return (
                  <div key={lvl} className="card-subtle" style={{ padding: '10px 12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <span style={{ fontWeight: 800, color: meta.color, fontSize: 13.5 }}>{lvl}</span>
                      <span style={{ fontWeight: 800, fontSize: 14 }}>{count}</span>
                    </div>
                    <div className="progress-track" style={{ height: 6 }}>
                      <div
                        className="progress-fill"
                        style={{ width: `${pct}%`, background: meta.color }}
                      />
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                      {pct}%
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Users Table Card */}
          <div className="card">
            <div className="admin-toolbar">
              <div className="admin-search-box">
                <Search size={16} color="var(--text-muted)" />
                <input
                  type="text"
                  placeholder={t('adminSearchPh')}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <div style={{ display: 'flex', gap: 5 }}>
                  {(['all', 'active', 'locked'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      className={`tab-chip ${statusFilter === st ? 'active' : ''}`}
                      onClick={() => setStatusFilter(st)}
                    >
                      {st === 'all' ? t('adminStatusAll') : st === 'active' ? t('adminStatusActive') : t('adminStatusLocked')}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className={`tab-chip ${showHiddenAdmins ? 'active' : ''}`}
                  onClick={() => setShowHiddenAdmins((v) => !v)}
                  title={showHiddenAdmins ? 'Quay lại danh sách học viên' : 'Mở mục ẩn chứa tài khoản quản trị hệ thống'}
                  data-testid="toggle-hidden-admins"
                >
                  <ShieldCheck size={13} />
                  {showHiddenAdmins
                    ? `${t('adminRoleAdmin')} (${overview.adminsCount})`
                    : `Mục ẩn (${overview.adminsCount})`}
                </button>
              </div>
            </div>

            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 10 }}>
              <strong>{filteredUsers.length}</strong> /{' '}
              <strong>{showHiddenAdmins ? overview.adminsCount : overview.learnersCount}</strong>{' '}
              {showHiddenAdmins ? t('adminRoleAdmin') : t('adminRoleLearner')}
            </div>

            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>{t('colLearner')}</th>
                    <th>{t('adminKpiStatus')}</th>
                    <th>{t('colGoal')}</th>
                    <th>{t('colMastered')}</th>
                    <th>{t('colTime')}</th>
                    <th style={{ textAlign: 'right' }}>{t('navAdmin')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>
                        Không tìm thấy tài khoản nào khớp bộ lọc.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => {
                      const isSelf = u.id === currentUser.id;
                      const meta = JLPT_META[u.targetJlpt];
                      return (
                        <tr key={u.id}>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <div
                                className="admin-avatar"
                                style={{
                                  background: u.role === 'admin' ? 'var(--accent)' : 'var(--indigo)',
                                }}
                              >
                                {getInitials(u.fullName)}
                              </div>
                              <div>
                                <div style={{ fontWeight: 700, fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 6 }}>
                                  <span>{u.fullName}</span>
                                  {isSelf && (
                                    <span className="pill status-review" style={{ fontSize: 10, padding: '1px 6px' }}>
                                      Bạn
                                    </span>
                                  )}
                                </div>
                                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                                  @{u.username} · {u.email}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
                              <span className={`pill ${u.role === 'admin' ? 'status-learning' : 'status-review'}`}>
                                {u.role === 'admin' ? <ShieldCheck size={11} /> : <Users size={11} />}
                                {u.role === 'admin' ? 'Quản trị' : 'Học viên'}
                              </span>
                              <span
                                className={`pill ${u.status === 'active' ? 'status-mastered' : 'status-new'}`}
                                style={
                                  u.status === 'locked'
                                    ? { background: 'var(--danger-soft)', color: 'var(--danger)' }
                                    : undefined
                                }
                              >
                                {u.status === 'active' ? 'Hoạt động' : 'Đã khóa'}
                              </span>
                            </div>
                          </td>

                          <td>
                            <span
                              className="pill"
                              style={{ background: meta.bg, color: meta.color, fontWeight: 800 }}
                            >
                              {u.targetJlpt}
                            </span>
                          </td>

                          <td>
                            <div style={{ fontSize: 12.5, fontWeight: 700 }}>
                              <span style={{ color: 'var(--jade)' }}>{u.metrics.masteredCount} thuộc</span>
                              {' / '}
                              <span>{u.metrics.studiedCount} đã học</span>
                            </div>
                            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', display: 'flex', gap: 6, marginTop: 2, whiteSpace: 'nowrap' }}>
                              <span>Đúng {u.metrics.accuracyPct}%</span>
                              <span>·</span>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                                <Flame size={11} color="var(--amber)" /> {u.metrics.currentStreak}d
                              </span>
                              <span>·</span>
                              <span>{u.metrics.mistakesCount} lỗi</span>
                            </div>
                          </td>

                          <td style={{ whiteSpace: 'nowrap' }}>
                            <div style={{ fontSize: 12.5, fontWeight: 600 }}>
                              Tạo: {formatShortDate(u.createdAt)}
                            </div>
                            <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                              Gần nhất: {formatDateTime(u.lastLoginAt)} ({u.loginCount} lượt)
                            </div>
                          </td>

                          <td>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 4, flexWrap: 'nowrap', alignItems: 'center' }}>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                title="Xem tiến độ chi tiết & điểm mạnh/yếu"
                                onClick={() => handleInspectUser(u)}
                                disabled={inspectLoading}
                              >
                                <Eye size={13} /> Tiến độ
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                title="Đặt lại mật khẩu"
                                onClick={() => {
                                  setResetTarget(u);
                                  setResetPasswordVal('');
                                  setResetErr(null);
                                }}
                              >
                                <KeyRound size={14} />
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                title={u.status === 'active' ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
                                disabled={isSelf}
                                onClick={() => handleToggleLock(u)}
                              >
                                {u.status === 'active' ? <Lock size={14} /> : <Unlock size={14} />}
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                title={u.role === 'admin' ? 'Hạ về Học viên' : 'Cấp quyền Quản trị'}
                                disabled={isSelf}
                                onClick={() => handleToggleRole(u)}
                              >
                                <Shield size={14} />
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                style={{ color: isSelf ? undefined : 'var(--danger)' }}
                                title="Xóa tài khoản"
                                disabled={isSelf}
                                onClick={() => setDeleteTarget(u)}
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}

      {/* Modal: Create New Account */}
      {showCreateModal && (
        <div className="modal-backdrop" onClick={() => setShowCreateModal(false)}>
          <div className="modal-panel" style={{ maxWidth: 500 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                <UserPlus size={19} color="var(--accent)" />
                <strong style={{ fontSize: 16 }}>Tạo tài khoản mới từ Quản trị</strong>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowCreateModal(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateUser} style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 13 }}>
              {createErr && (
                <div className="auth-alert error">
                  <AlertTriangle size={15} />
                  <span>{createErr}</span>
                </div>
              )}
              <div className="form-field">
                <label>Họ và tên</label>
                <input
                  className="input-box"
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  required
                />
              </div>
              <div className="form-two-col">
                <div className="form-field">
                  <label>Tên đăng nhập</label>
                  <input
                    className="input-box"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    required
                  />
                </div>
                <div className="form-field">
                  <label>Email</label>
                  <input
                    type="email"
                    className="input-box"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="form-field">
                <label>Mật khẩu khởi tạo (≥ 6 ký tự)</label>
                <input
                  type="password"
                  className="input-box"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>
              <div className="form-two-col">
                <div className="form-field">
                  <label>{t('adminRoleAll')}</label>
                  <CustomSelect
                    variant="full"
                    value={newRole}
                    onChange={(v) => setNewRole(v as UserRole)}
                    options={[
                      { value: 'learner', label: t('adminRoleLearner') },
                      { value: 'admin', label: t('adminRoleAdmin') },
                    ]}
                  />
                </div>
                <div className="form-field">
                  <label>{t('targetJlptField')}</label>
                  <CustomSelect
                    variant="full"
                    value={newTargetJlpt}
                    onChange={(v) => setNewTargetJlpt(v as JlptLevel)}
                    options={JLPT_LEVELS.map((l) => ({ value: l, label: l }))}
                  />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowCreateModal(false)}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary" disabled={creating}>
                  <UserPlus size={15} /> {creating ? 'Đang tạo...' : 'Tạo tài khoản'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Reset Password */}
      {resetTarget && (
        <div className="modal-backdrop" onClick={() => setResetTarget(null)}>
          <div className="modal-panel" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <strong>Đặt lại mật khẩu cho @{resetTarget.username}</strong>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setResetTarget(null)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleResetPassword} style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
              {resetErr && (
                <div className="auth-alert error">
                  <AlertTriangle size={15} />
                  <span>{resetErr}</span>
                </div>
              )}
              <div className="form-field">
                <label>Mật khẩu mới (≥ 6 ký tự)</label>
                <input
                  type="password"
                  className="input-box"
                  value={resetPasswordVal}
                  onChange={(e) => setResetPasswordVal(e.target.value)}
                  placeholder="Nhập mật khẩu mới"
                  required
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setResetTarget(null)}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary btn-sm">
                  Xác nhận đặt lại
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Confirm Delete */}
      {deleteTarget && (
        <div className="modal-backdrop" onClick={() => setDeleteTarget(null)}>
          <div className="modal-panel" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <strong style={{ color: 'var(--danger)' }}>Xác nhận xóa tài khoản</strong>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDeleteTarget(null)}>
                <X size={18} />
              </button>
            </div>
            <div style={{ padding: 20 }}>
              <p style={{ marginTop: 0, fontSize: 13.5 }}>
                Bạn chắc chắn muốn xóa vĩnh viễn tài khoản <strong>{deleteTarget.fullName}</strong> (<code>@{deleteTarget.username}</code>) cùng toàn bộ dữ liệu học tập của tài khoản này?
              </p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDeleteTarget(null)}>
                  Hủy
                </button>
                <button type="button" className="btn btn-primary btn-sm" onClick={handleDeleteUser}>
                  <Trash2 size={14} /> Xóa tài khoản
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Inspect Learner Detailed Progress */}
      {inspected && inspectedAnalytics && (
        <div className="modal-backdrop" onClick={() => setInspected(null)}>
          <div className="modal-panel" style={{ maxWidth: 760 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <strong style={{ fontSize: 16 }}>
                  Hồ sơ tiến độ học tập: {inspected.user.fullName} (@{inspected.user.username})
                </strong>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {inspected.user.email} · Mục tiêu {inspected.user.targetJlpt} · Tham gia {formatShortDate(inspected.user.createdAt)}
                </div>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setInspected(null)}>
                <X size={18} />
              </button>
            </div>
            <div style={{ padding: 20, maxHeight: '76vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="kpi-grid">
                <div className="card-subtle">
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Đã thuộc</div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--jade)' }}>
                    {inspectedAnalytics.masteredCount}
                  </div>
                </div>
                <div className="card-subtle">
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Đang học / Ôn</div>
                  <div style={{ fontSize: 22, fontWeight: 800 }}>
                    {inspectedAnalytics.learningCount + inspectedAnalytics.reviewCount}
                  </div>
                </div>
                <div className="card-subtle">
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Độ chính xác</div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--indigo)' }}>
                    {inspectedAnalytics.overallAccuracy}%
                  </div>
                </div>
                <div className="card-subtle">
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Chuỗi ngày (Streak)</div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--accent)' }}>
                    {inspectedAnalytics.currentStreak} ngày
                  </div>
                </div>
              </div>

              <div>
                <strong style={{ display: 'block', fontSize: 13.5, marginBottom: 8 }}>
                  Tiến độ theo khung JLPT N5 → N1
                </strong>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {inspectedAnalytics.jlptSummaries.map((lv) => (
                    <div key={lv.level} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <strong style={{ width: 32, color: JLPT_META[lv.level].color }}>{lv.level}</strong>
                      <div className="progress-track" style={{ flex: 1, height: 8 }}>
                        <div
                          className="progress-fill"
                          style={{
                            width: `${lv.total > 0 ? Math.round((lv.mastered / lv.total) * 100) : 0}%`,
                            background: JLPT_META[lv.level].color,
                          }}
                        />
                      </div>
                      <span style={{ fontSize: 12, width: 125, textAlign: 'right', color: 'var(--text-secondary)' }}>
                        {lv.mastered} thuộc / {lv.total} chữ
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="equal-two-col">
                <div className="card-subtle">
                  <strong style={{ fontSize: 13, color: 'var(--jade)' }}>Điểm mạnh nổi bật</strong>
                  {inspectedAnalytics.strengths.length === 0 ? (
                    <p style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 0 }}>
                      Học viên chưa có đủ lượt ôn để phân tích điểm mạnh.
                    </p>
                  ) : (
                    <ul style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 12.5 }}>
                      {inspectedAnalytics.strengths.slice(0, 3).map((s, i) => (
                        <li key={i} style={{ marginBottom: 4 }}>
                          <strong>{s.title}:</strong> {s.detail}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="card-subtle">
                  <strong style={{ fontSize: 13, color: 'var(--danger)' }}>Điểm yếu cần kèm cặp</strong>
                  {inspectedAnalytics.weaknesses.length === 0 ? (
                    <p style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 0 }}>
                      Chưa ghi nhận nhóm lỗi lặp lại nào.
                    </p>
                  ) : (
                    <ul style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 12.5 }}>
                      {inspectedAnalytics.weaknesses.slice(0, 3).map((w, i) => (
                        <li key={i} style={{ marginBottom: 4 }}>
                          <strong>{w.title}:</strong> {w.detail}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
