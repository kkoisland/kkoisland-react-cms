import './Footer.scss';

const Footer = () => {
  return (
    <footer className="footer">
      <div>
        <a
          href="https://www.kkoisland.com/"
          target="_blank"
          rel="noreferrer"
          className="footer-profile-link"
        >
          👤 PROFILE
        </a>
      </div>
      <div>© 2018– kkoisland.com</div>
      <div>This site uses Google Analytics.</div>
    </footer>
  );
};
export default Footer;
