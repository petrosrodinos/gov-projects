import type { FC, ReactNode } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/ui/status-badge";
import { Money, DataUnavailable } from "@/components/ui/data-unavailable";
import { CpvTagList } from "@/components/ui/cpv-tag";
import { ProcedureTypeFormOptions } from "@/config/constants/dropdowns/procurement/procurement-type-form.options";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { formatDate } from "@/lib/format";
import { Routes } from "@/routes/routes";
import { ProcurementStatuses } from "@/features/procurement/interfaces/procurement.interfaces";
import type { AwardListItem, ContractListItem, PaymentListItem } from "@/features/historical/interfaces/historical.interfaces";
import { AuthorityLink, OfficialLink, RecordTitle, SupplierLinks } from "./record-cells";
import { SaveItemButton } from "@/features/saved-items/components/save-item-button";

const DateCell: FC<{ value: string | null }> = ({ value }) => (value ? <span className="whitespace-nowrap tabular-nums">{formatDate(value)}</span> : <DataUnavailable />);

/** Scrolls horizontally inside its card on narrow screens (DESIGN.MD responsive tables). */
export const TableFrame: FC<{ children: ReactNode }> = ({ children }) => (
  <div className="overflow-x-auto rounded-lg border border-border bg-card">
    <Table className="text-[13px]">{children}</Table>
  </div>
);

const Head: FC<{ children: ReactNode; right?: boolean }> = ({ children, right }) => <TableHead className={right ? "whitespace-nowrap bg-surface-soft text-right" : "whitespace-nowrap bg-surface-soft"}>{children}</TableHead>;

export const ContractsTable: FC<{ rows: ContractListItem[]; cpvLabels?: Record<string, string> }> = ({ rows, cpvLabels }) => (
  <TableFrame>
    <TableHeader>
      <TableRow>
        <Head>Status</Head>
        <Head>Contract</Head>
        <Head>Authority</Head>
        <Head>Supplier(s)</Head>
        <Head right>Value (excl. VAT)</Head>
        <Head>Signed</Head>
        <Head>Procedure</Head>
        <Head>CPV</Head>
        <Head>Source</Head>
        <Head>
          <span className="sr-only">Save</span>
        </Head>
      </TableRow>
    </TableHeader>
    <TableBody>
      {rows.map((c) => (
        <TableRow key={c.id}>
          <TableCell>
            <StatusBadge status={ProcurementStatuses.CONTRACTED} />
          </TableCell>
          <TableCell>
            <RecordTitle title={c.title} to={Routes.competitions.contract(c.id)} reference={c.reference_number} />
          </TableCell>
          <TableCell>
            <AuthorityLink authority={c.authority} />
          </TableCell>
          <TableCell>
            <SupplierLinks suppliers={c.suppliers} />
          </TableCell>
          <TableCell className="text-right">
            <Money value={c.contract_value} className="whitespace-nowrap" />
          </TableCell>
          <TableCell>
            <DateCell value={c.signed_date} />
          </TableCell>
          <TableCell className="whitespace-nowrap">{getDropdownOptionLabel(ProcedureTypeFormOptions, c.procedure_type)}</TableCell>
          <TableCell>
            <CpvTagList codes={c.cpv_codes} labels={cpvLabels} />
          </TableCell>
          <TableCell>
            <OfficialLink url={c.official_url} iconOnly />
          </TableCell>
          <TableCell>
            <SaveItemButton type="contract" id={c.id} saved={c.is_saved} />
          </TableCell>
        </TableRow>
      ))}
    </TableBody>
  </TableFrame>
);

export const AwardsTable: FC<{ rows: AwardListItem[]; cpvLabels?: Record<string, string> }> = ({ rows, cpvLabels }) => (
  <TableFrame>
    <TableHeader>
      <TableRow>
        <Head>Status</Head>
        <Head>Award</Head>
        <Head>Authority</Head>
        <Head>Winner(s)</Head>
        <Head right>Award value</Head>
        <Head right>Budget</Head>
        <Head>Award date</Head>
        <Head>Procedure</Head>
        <Head>CPV</Head>
        <Head>Source</Head>
        <Head>
          <span className="sr-only">Save</span>
        </Head>
      </TableRow>
    </TableHeader>
    <TableBody>
      {rows.map((a) => (
        <TableRow key={a.id}>
          <TableCell>
            <StatusBadge status={ProcurementStatuses.AWARDED} />
          </TableCell>
          <TableCell>
            <RecordTitle title={a.title} to={Routes.competitions.award(a.id)} reference={a.reference_number} />
          </TableCell>
          <TableCell>
            <AuthorityLink authority={a.authority} />
          </TableCell>
          <TableCell>
            <SupplierLinks suppliers={a.suppliers} />
          </TableCell>
          <TableCell className="text-right">
            <Money value={a.award_value} className="whitespace-nowrap" />
          </TableCell>
          <TableCell className="text-right text-muted-foreground">
            <Money value={a.budget} className="whitespace-nowrap" />
          </TableCell>
          <TableCell>
            <DateCell value={a.award_date} />
          </TableCell>
          <TableCell className="whitespace-nowrap">{getDropdownOptionLabel(ProcedureTypeFormOptions, a.procedure_type)}</TableCell>
          <TableCell>
            <CpvTagList codes={a.cpv_codes} labels={cpvLabels} />
          </TableCell>
          <TableCell>
            <OfficialLink url={a.official_url ?? a.document_url} iconOnly />
          </TableCell>
          <TableCell>
            <SaveItemButton type="award" id={a.id} saved={a.is_saved} />
          </TableCell>
        </TableRow>
      ))}
    </TableBody>
  </TableFrame>
);

export const PaymentsTable: FC<{ rows: PaymentListItem[]; cpvLabels?: Record<string, string> }> = ({ rows, cpvLabels }) => (
  <TableFrame>
    <TableHeader>
      <TableRow>
        <Head>Status</Head>
        <Head>Payment</Head>
        <Head>Authority</Head>
        <Head>Payee</Head>
        <Head right>Amount (excl. VAT)</Head>
        <Head>Paid on</Head>
        <Head>Contract ref.</Head>
        <Head>CPV</Head>
        <Head>Source</Head>
      </TableRow>
    </TableHeader>
    <TableBody>
      {rows.map((p) => (
        <TableRow key={p.id}>
          <TableCell>
            <StatusBadge status={ProcurementStatuses.PAID} />
          </TableCell>
          <TableCell>
            <RecordTitle title={p.title} reference={p.reference_number} />
          </TableCell>
          <TableCell>
            <AuthorityLink authority={p.authority} />
          </TableCell>
          <TableCell>
            <SupplierLinks suppliers={p.supplier ? [p.supplier] : []} emptyReason="The payment record does not identify the payee." />
          </TableCell>
          <TableCell className="text-right">
            <Money value={p.amount} className="whitespace-nowrap" />
          </TableCell>
          <TableCell>
            <DateCell value={p.payment_date} />
          </TableCell>
          <TableCell>{p.contract_reference ? <span className="font-code text-[11px]">{p.contract_reference}</span> : <DataUnavailable />}</TableCell>
          <TableCell>
            <CpvTagList codes={p.cpv_codes} labels={cpvLabels} />
          </TableCell>
          <TableCell>
            <OfficialLink url={p.official_url} iconOnly />
          </TableCell>
        </TableRow>
      ))}
    </TableBody>
  </TableFrame>
);
