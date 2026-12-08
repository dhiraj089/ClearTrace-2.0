export const DEVELOPER_PORTFOLIO_URL = 'https://dhirajjadhavportfolio.vercel.app/';

export default function DeveloperCredit({ className = '', linkRef = null }) {
  return (
    <span className={`ct-developer-credit ${className}`.trim()}>
      Developed by{' '}
      <a
        ref={linkRef}
        href={DEVELOPER_PORTFOLIO_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="ct-developer-link"
      >
        Dhiraj Jadhav
      </a>
    </span>
  );
}
