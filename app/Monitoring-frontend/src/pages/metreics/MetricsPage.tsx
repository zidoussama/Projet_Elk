import AppBar from '../components/appbar'
import Footer from '../components/footer'
import { useQuery } from '@tanstack/react-query'
import { grafanaConfigQuery } from '../../api/config'


export default function Monitoring() {
  const { data, isLoading, isError } = useQuery(grafanaConfigQuery)

  return (
    <div className="w-full min-h-screen p-4">
      <AppBar activeItem="Metrics" />

      <div className="w-full h-[850px] rounded-xl overflow-hidden border">
        {isLoading && <div className="p-4">Loading Grafana dashboard...</div>}
        {isError && <div className="p-4">Unable to load the Grafana dashboard configuration.</div>}
        {data?.grafanaUrl && (
          <iframe
            src={data.grafanaUrl}
            title="Grafana Kubernetes Dashboard"
            className="w-full h-full"
            loading="lazy"
          />
        )}
      </div>
      <Footer />    
    </div>
  );
}
