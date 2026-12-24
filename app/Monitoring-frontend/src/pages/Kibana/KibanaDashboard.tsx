import AppBar from '../components/appbar'
import Footer from '../components/footer'
import { useQuery } from '@tanstack/react-query'
import { kibanaConfigQuery } from '../../api/config'


function KibanaDashboard() {
  const { data, isLoading, isError } = useQuery(kibanaConfigQuery)

  return (
    <div>
    <div className="files-page">
      <AppBar activeItem="Kibana" />
      {isLoading && <div>Loading Kibana dashboard...</div>}
      {isError && <div>Unable to load the Kibana dashboard configuration.</div>}
      {data?.kibanaUrl && (
        <iframe
          title="LogSight analytics"
          src={data.kibanaUrl}
          style={{ width: '100%', height: '85vh', border: 0 }}
        />
      )}
      <Footer />
    </div>
    </div>
  )
}
export default KibanaDashboard

