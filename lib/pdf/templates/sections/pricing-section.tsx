import { Text, View } from "@react-pdf/renderer";

import type { ProposalPdfDocumentModel } from "@/lib/pdf/pdfTypes";
import { formatCurrency } from "@/lib/utils/formatters";
import {
  PageFrame,
  pdfSectionStyles,
} from "@/lib/pdf/templates/sections/common";

export function PricingSection({
  document,
}: {
  document: ProposalPdfDocumentModel;
}) {
  return (
    <PageFrame document={document}>
      <View style={pdfSectionStyles.sectionCard}>
        <Text style={pdfSectionStyles.sectionLabel}>Pricing</Text>
        <Text style={pdfSectionStyles.sectionTitle}>Service Pricing & Structure</Text>
        <Text style={pdfSectionStyles.leadBody}>
          Pricing reflects the saved proposal version, selected service cadence,
          and only the client-facing items intended for delivery.
        </Text>
      </View>

      <View style={pdfSectionStyles.splitGrid}>
        <View style={pdfSectionStyles.splitColumn}>
          <View style={pdfSectionStyles.statCard}>
            <Text style={pdfSectionStyles.statLabel}>Recurring Total</Text>
            <Text style={pdfSectionStyles.statValue}>
              {formatCurrency(document.pricing.summary.monthlyTotal)}
            </Text>
            <Text style={pdfSectionStyles.statHint}>
              Includes recurring service, monthly add-ons, consumables, discounts,
              and tax where applicable.
            </Text>
          </View>
        </View>

        <View style={pdfSectionStyles.splitColumn}>
          <View style={pdfSectionStyles.statCard}>
            <Text style={pdfSectionStyles.statLabel}>One-Time Total</Text>
            <Text style={pdfSectionStyles.statValue}>
              {formatCurrency(document.pricing.summary.oneTimeTotal)}
            </Text>
            <Text style={pdfSectionStyles.statHint}>
              Includes project work, startup cost, one-time add-ons, discounts, and
              tax where applicable.
            </Text>
          </View>
        </View>
      </View>

      <View style={pdfSectionStyles.sectionCard}>
        {document.pricing.lines.map((line, index) => (
          <View key={`pricing-line-${index}`} style={pdfSectionStyles.tableRow}>
            <View style={{ flex: 1 }}>
              <Text style={pdfSectionStyles.tableLabel}>
                {line.label}
                {line.cadence === "monthly" ? " | Monthly" : " | One-Time"}
              </Text>
              {line.note ? (
                <Text style={pdfSectionStyles.tableNote}>{line.note}</Text>
              ) : null}
            </View>
            <Text style={pdfSectionStyles.tableAmount}>
              {line.variant === "deduction" ? "-" : ""}
              {formatCurrency(line.amount)}
            </Text>
          </View>
        ))}

        {document.pricing.addOns.length > 0 ? (
          <View style={{ marginTop: 8 }}>
            <Text style={pdfSectionStyles.termsSubheading}>Options / Add-Ons</Text>
            {document.pricing.addOns.map((addOn, index) => (
              <View key={`addon-${index}`} style={pdfSectionStyles.tableRow}>
                <View style={{ flex: 1 }}>
                  <Text style={pdfSectionStyles.tableLabel}>
                    {addOn.label}
                    {addOn.quantity ? ` | Qty ${addOn.quantity}` : ""}
                    {addOn.unit ? ` ${addOn.unit}` : ""}
                  </Text>
                  {addOn.description ? (
                    <Text style={pdfSectionStyles.tableNote}>{addOn.description}</Text>
                  ) : null}
                </View>
                <Text style={pdfSectionStyles.tableAmount}>
                  {formatCurrency(addOn.total)}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        <View style={[pdfSectionStyles.tableRow, { borderBottomWidth: 0, marginTop: 6 }]}>
          <Text style={[pdfSectionStyles.tableLabel, { fontFamily: "Helvetica-Bold" }]}>
            Client Total Snapshot
          </Text>
          <Text style={[pdfSectionStyles.tableAmount, { fontFamily: "Times-Bold" }]}>
            {document.pricing.grandTotalLabel}
          </Text>
        </View>
      </View>
    </PageFrame>
  );
}
