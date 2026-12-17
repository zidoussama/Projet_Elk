import AppBar from '../components/appbar'
import Footer from '../components/footer'


export default function Monitoring() {
  return (
    <div className="w-full min-h-screen p-4">
      <AppBar activeItem="metrics" />

      <div className="w-full h-[850px] rounded-xl overflow-hidden border">
        <iframe
          src="http://localhost:3000/goto/bg7kwwut44cg0c?orgId=1"
          title="Grafana Kubernetes Dashboard"
          className="w-full h-full"
          loading="lazy"
        />
      </div>
      <Footer />    
    </div>
  );
}
