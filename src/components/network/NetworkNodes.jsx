import { memo } from 'react';
import { Handle, Position } from 'reactflow';
import { User, Store, ShieldAlert, CheckCircle2, PlusCircle } from 'lucide-react';
import { formatInr } from '../../utils/networkLayout';

const HANDLE_STYLE = {
  width: 8,
  height: 8,
  background: 'transparent',
  border: 'none',
  pointerEvents: 'none',
};

function FourSideHandles() {
  return (
    <>
      <Handle id="top" type="source" position={Position.Top} style={HANDLE_STYLE} />
      <Handle id="top" type="target" position={Position.Top} style={HANDLE_STYLE} />
      <Handle id="right" type="source" position={Position.Right} style={HANDLE_STYLE} />
      <Handle id="right" type="target" position={Position.Right} style={HANDLE_STYLE} />
      <Handle id="bottom" type="source" position={Position.Bottom} style={HANDLE_STYLE} />
      <Handle id="bottom" type="target" position={Position.Bottom} style={HANDLE_STYLE} />
      <Handle id="left" type="source" position={Position.Left} style={HANDLE_STYLE} />
      <Handle id="left" type="target" position={Position.Left} style={HANDLE_STYLE} />
    </>
  );
}

function getRiskPillStyle(riskLevel) {
  switch (riskLevel) {
    case 'CRITICAL':
      return { background: '#B42318', color: '#FFFFFF' };
    case 'HIGH':
      return { background: '#FFF0E5', color: '#C2410C', border: '1px solid #FBD3B6' };
    case 'MEDIUM':
      return { background: '#FFF5D6', color: '#B7791F', border: '1px solid #F5DF98' };
    default:
      return { background: '#F1F5F9', color: '#294661', border: '1px solid #D9E2EC' };
  }
}

export const CustomerNode = memo(function CustomerNode({ data, selected }) {
  const isSuspicious = Boolean(data.flagged);
  const isDimmed = Boolean(data.dimmed);
  const isHighlighted = Boolean(data.highlighted) || selected;
  const isFrozen = data.controls?.account_status === 'FROZEN';

  const borderColor = isSuspicious ? '#B42318' : isHighlighted ? '#142B45' : '#CBD5E1';
  const bgColor = isSuspicious ? '#FFF9F9' : '#FFFFFF';
  const ringShadow = isHighlighted
    ? isSuspicious
      ? '0 0 0 3px rgba(180, 35, 24, 0.2), 0 6px 16px rgba(180, 35, 24, 0.12)'
      : '0 0 0 3px rgba(20, 43, 69, 0.16), 0 6px 16px rgba(15, 23, 42, 0.1)'
    : data.isCenter
      ? '0 4px 14px rgba(20, 43, 69, 0.12)'
      : '0 1px 4px rgba(15, 23, 42, 0.06)';

  const tooltip = `${data.name} (${data.entityId}) • ${data.bank || 'Bank N/A'} • Risk: ${data.riskLevel} • Volume: ${formatInr(data.totalVolume)}`;

  return (
    <div
      className="tn-node tn-customer-node"
      title={tooltip}
      style={{
        width: 224,
        borderRadius: 28,
        border: `${data.isCenter || isHighlighted ? 2.5 : 1.75}px solid ${borderColor}`,
        background: bgColor,
        boxShadow: ringShadow,
        opacity: isDimmed ? 0.2 : 1,
        transition: 'opacity 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease',
        padding: '10px 14px',
        cursor: 'pointer',
        position: 'relative',
      }}
    >
      <FourSideHandles />

      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {/* Circular Profile Avatar */}
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: '50%',
            flexShrink: 0,
            background: isSuspicious ? '#B42318' : '#E6EFFA',
            color: isSuspicious ? '#FFFFFF' : '#142B45',
            border: isSuspicious ? '2px solid #912018' : '1.5px solid #BFD6F2',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
          }}
        >
          {isSuspicious ? <ShieldAlert size={19} /> : <User size={19} />}
        </div>

        {/* Name, Type & UPI */}
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 2 }}>
            <span
              style={{
                fontSize: 9.5,
                fontWeight: 700,
                letterSpacing: '0.5px',
                color: '#64748B',
                textTransform: 'uppercase',
              }}
            >
              Customer
            </span>
            {isSuspicious && (
              <span
                style={{
                  ...getRiskPillStyle(data.riskLevel),
                  fontSize: 9,
                  fontWeight: 700,
                  padding: '1px 6px',
                  borderRadius: 99,
                  lineHeight: 1.4,
                }}
              >
                {data.riskLevel}
              </span>
            )}
          </div>

          <div
            style={{
              fontSize: 13,
              fontWeight: 700,
              color: '#0F172A',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              lineHeight: 1.25,
            }}
          >
            {data.name}
          </div>

          <div
            style={{
              fontSize: 11,
              fontFamily: "'JetBrains Mono', monospace",
              color: '#64748B',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              marginTop: 1,
            }}
          >
            {data.upi}
          </div>
        </div>
      </div>

      {/* Footer Metrics */}
      <div
        style={{
          marginTop: 8,
          paddingTop: 6,
          borderTop: `1px solid ${isSuspicious ? '#FEE2E2' : '#F1F5F9'}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
          fontSize: 11,
        }}
      >
        <span style={{ color: '#475569', fontWeight: 600 }}>
          {data.txCount} {data.txCount === 1 ? 'txn' : 'txns'}
        </span>

        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          {data.flaggedCount > 0 && (
            <span
              style={{
                background: '#FDE8E7',
                color: '#B42318',
                border: '1px solid #F5C2BF',
                fontSize: 10,
                fontWeight: 700,
                padding: '1px 6px',
                borderRadius: 99,
              }}
            >
              {data.flaggedCount} flagged
            </span>
          )}
          {isFrozen && (
            <span
              style={{
                background: '#E6EFFA',
                color: '#2563A6',
                fontSize: 9.5,
                fontWeight: 700,
                padding: '1px 5px',
                borderRadius: 99,
              }}
            >
              FROZEN
            </span>
          )}
          {data.isCenter && (
            <span
              style={{
                background: '#142B45',
                color: '#FFFFFF',
                fontSize: 9,
                fontWeight: 700,
                padding: '1px 6px',
                borderRadius: 99,
                letterSpacing: '0.4px',
              }}
            >
              FOCUS
            </span>
          )}
        </div>
      </div>
    </div>
  );
});

export const MerchantNode = memo(function MerchantNode({ data, selected }) {
  const isSuspicious = Boolean(data.flagged);
  const isDimmed = Boolean(data.dimmed);
  const isHighlighted = Boolean(data.highlighted) || selected;

  const borderColor = isSuspicious ? '#B42318' : isHighlighted ? '#142B45' : '#CBD5E1';
  const accentColor = isSuspicious ? '#B42318' : '#294661';
  const bgColor = isSuspicious ? '#FFFBFB' : '#FFFFFF';
  const ringShadow = isHighlighted
    ? isSuspicious
      ? '0 0 0 3px rgba(180, 35, 24, 0.18), 0 6px 16px rgba(180, 35, 24, 0.1)'
      : '0 0 0 3px rgba(20, 43, 69, 0.16), 0 6px 16px rgba(15, 23, 42, 0.1)'
    : '0 1px 4px rgba(15, 23, 42, 0.06)';

  const tooltip = `${data.name} (${data.category || 'Merchant'}) • ${data.upi} • ${data.txCount} txns • Volume: ${formatInr(data.totalVolume)}`;

  return (
    <div
      className="tn-node tn-merchant-node"
      title={tooltip}
      style={{
        width: 236,
        borderRadius: 10,
        border: `${isHighlighted ? 2.25 : 1.5}px solid ${borderColor}`,
        borderLeft: `5px solid ${accentColor}`,
        background: bgColor,
        boxShadow: ringShadow,
        opacity: isDimmed ? 0.2 : 1,
        transition: 'opacity 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease',
        padding: '10px 12px',
        cursor: 'pointer',
        position: 'relative',
      }}
    >
      <FourSideHandles />

      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 9 }}>
        {/* Rectangular Merchant Icon */}
        <div
          style={{
            width: 34,
            height: 34,
            borderRadius: 8,
            flexShrink: 0,
            background: isSuspicious ? '#FDE8E7' : '#E6EFFA',
            color: isSuspicious ? '#B42318' : '#142B45',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginTop: 2,
          }}
        >
          <Store size={17} />
        </div>

        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4, marginBottom: 2 }}>
            <span
              style={{
                fontSize: 9.5,
                fontWeight: 700,
                letterSpacing: '0.4px',
                color: '#64748B',
                textTransform: 'uppercase',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              Merchant {data.category ? `· ${data.category}` : ''}
            </span>
            {data.isVerified && (
              <CheckCircle2 size={12} style={{ color: '#15803D', flexShrink: 0 }} title="Verified Merchant" />
            )}
          </div>

          <div
            style={{
              fontSize: 13,
              fontWeight: 700,
              color: '#0F172A',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              lineHeight: 1.25,
            }}
          >
            {data.name}
          </div>

          <div
            style={{
              fontSize: 11,
              fontFamily: "'JetBrains Mono', monospace",
              color: '#64748B',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              marginTop: 1,
            }}
          >
            {data.upi}
          </div>
        </div>
      </div>

      {/* Footer Metrics */}
      <div
        style={{
          marginTop: 8,
          paddingTop: 6,
          borderTop: `1px solid ${isSuspicious ? '#FEE2E2' : '#F1F5F9'}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
          fontSize: 11,
        }}
      >
        <span style={{ color: '#475569', fontWeight: 600 }}>
          {data.txCount} {data.txCount === 1 ? 'txn' : 'txns'} · {formatInr(data.totalVolume)}
        </span>

        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          {data.flaggedCount > 0 && (
            <span
              style={{
                background: '#B42318',
                color: '#FFFFFF',
                fontSize: 9.5,
                fontWeight: 700,
                padding: '1px 6px',
                borderRadius: 4,
              }}
            >
              {data.flaggedCount} flag
            </span>
          )}
          {data.hasMoreConnections && (
            <PlusCircle
              size={13}
              style={{ color: '#64748B', flexShrink: 0 }}
              title="Has more connected customers (select to expand)"
            />
          )}
        </div>
      </div>
    </div>
  );
});

