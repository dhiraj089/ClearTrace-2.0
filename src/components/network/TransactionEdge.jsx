import { memo } from 'react';
import { BaseEdge, EdgeLabelRenderer, getBezierPath } from 'reactflow';

function getOffsetQuadPath(sourceX, sourceY, targetX, targetY, offset) {
  const midX = (sourceX + targetX) / 2;
  const midY = (sourceY + targetY) / 2;
  const dx = targetX - sourceX;
  const dy = targetY - sourceY;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  // Perpendicular unit vector
  const nx = -dy / len;
  const ny = dx / len;

  const ctrlX = midX + nx * offset * 2;
  const ctrlY = midY + ny * offset * 2;

  // Point at t = 0.5 on quadratic Bezier
  const labelX = 0.25 * sourceX + 0.5 * ctrlX + 0.25 * targetX;
  const labelY = 0.25 * sourceY + 0.5 * ctrlY + 0.25 * targetY;

  const path = `M ${sourceX},${sourceY} Q ${ctrlX},${ctrlY} ${targetX},${targetY}`;
  return [path, labelX, labelY];
}

export const TransactionEdge = memo(function TransactionEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerEnd,
  data,
  selected,
}) {
  const isSuspicious = Boolean(data?.isSuspicious);
  const isSelected = Boolean(selected || data?.isSelected);
  const isDimmed = Boolean(data?.dimmed);
  const hasReverse = Boolean(data?.hasReverse);
  const curveOffset = data?.curveOffset || 0;

  let edgePath;
  let labelX;
  let labelY;

  if (hasReverse && curveOffset !== 0) {
    [edgePath, labelX, labelY] = getOffsetQuadPath(
      sourceX,
      sourceY,
      targetX,
      targetY,
      curveOffset
    );
  } else {
    [edgePath, labelX, labelY] = getBezierPath({
      sourceX,
      sourceY,
      sourcePosition,
      targetX,
      targetY,
      targetPosition,
      curvature: 0.22,
    });
  }

  const strokeColor = isSuspicious ? '#B42318' : isSelected ? '#142B45' : '#64748B';
  const strokeWidth = (data?.strokeWidth || 2) + (isSelected ? 1.2 : 0);

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        interactionWidth={22}
        className={isSelected ? 'tn-edge-selected-animated' : ''}
        style={{
          stroke: strokeColor,
          strokeWidth,
          opacity: isDimmed ? 0.14 : isSelected ? 1 : isSuspicious ? 0.92 : 0.72,
          transition: 'opacity 0.2s ease, stroke-width 0.2s ease',
        }}
      />

      <EdgeLabelRenderer>
        <div
          className="nodrag nopan tn-edge-label"
          onClick={(e) => {
            e.stopPropagation();
            if (typeof data?.onSelectEdge === 'function') {
              data.onSelectEdge(id);
            }
          }}
          style={{
            position: 'absolute',
            transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            pointerEvents: 'all',
            cursor: 'pointer',
            opacity: isDimmed ? 0.15 : 1,
            transition: 'opacity 0.2s ease, transform 0.15s ease',
            zIndex: isSelected ? 40 : isSuspicious ? 20 : 10,
          }}
          title={`${data?.senderName || ''} → ${data?.receiverName || ''} (${data?.labelText || ''})`}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '3px 8px',
              borderRadius: 99,
              fontSize: 11,
              fontWeight: isSuspicious || isSelected ? 700 : 600,
              fontFamily: "'JetBrains Mono', monospace",
              background: isSelected
                ? isSuspicious
                  ? '#B42318'
                  : '#142B45'
                : isSuspicious
                  ? '#FDE8E7'
                  : '#FFFFFF',
              color: isSelected
                ? '#FFFFFF'
                : isSuspicious
                  ? '#B42318'
                  : '#142B45',
              border: `1px solid ${
                isSelected
                  ? isSuspicious
                    ? '#912018'
                    : '#142B45'
                  : isSuspicious
                    ? '#F5C2BF'
                    : '#D9E2EC'
              }`,
              boxShadow: isSelected
                ? '0 3px 10px rgba(15, 23, 42, 0.2)'
                : '0 1px 4px rgba(15, 23, 42, 0.08)',
              whiteSpace: 'nowrap',
            }}
          >
            <span>{data?.labelText}</span>
          </div>
        </div>
      </EdgeLabelRenderer>
    </>
  );
});

