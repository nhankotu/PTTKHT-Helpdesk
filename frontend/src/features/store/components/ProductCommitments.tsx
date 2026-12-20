import {
  CustomerServiceOutlined,
  FileTextOutlined,
  InboxOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";

export function ProductCommitments({ box }: { box: string }) {
  return (
    <section className="pd-cps-commitments" aria-label="Cam kết sản phẩm">
      <h2>Cam kết sản phẩm</h2>
      <div className="pd-commit-grid">
        <div className="pd-commit-card">
          <InboxOutlined className="pd-commit-icon" />
          <p>Mới, đầy đủ phụ kiện từ nhà sản xuất</p>
        </div>
        <div className="pd-commit-card">
          <SafetyCertificateOutlined className="pd-commit-icon" />
          <p>
            1 ĐỔI 1 trong 30 ngày nếu có lỗi phần cứng nhà sản xuất. Bảo hành 12
            tháng tại trung tâm bảo hành chính hãng.
          </p>
        </div>
        <div className="pd-commit-card" id="trong-hop">
          <CustomerServiceOutlined className="pd-commit-icon" />
          <p>{box}</p>
        </div>
        <div className="pd-commit-card">
          <FileTextOutlined className="pd-commit-icon" />
          <p>Giá sản phẩm đã bao gồm thuế VAT, hỗ trợ xuất hóa đơn đầy đủ.</p>
        </div>
      </div>
    </section>
  );
}
