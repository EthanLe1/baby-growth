/* =====================================================================
 * 后端配置 —— 部署时只需修改下面两个值（获取方法见《部署操作指引》第 3 步）
 *
 * 说明：anon key 是 Supabase 设计上就"公开"的键，放在网页源码里不构成泄露；
 * 真正的安全防线是数据库服务端强制校验的共享口令（口令永不写入任何代码）。
 * ===================================================================== */
window.APP_CONFIG = {
  SUPABASE_URL: 'https://lhmtiankyrbsrtqoeazt.supabase.co',           // 已填好（代码会自动拼接 /rest/v1/，这里只保留根地址）
  SUPABASE_ANON_KEY: 'sb_publishable_Td9KC8iXQHwohLDDWukg7A_23hWgj_M'                     // ← 粘贴 anon public key
};