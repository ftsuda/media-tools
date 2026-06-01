import { Navigate, type RouteObject } from 'react-router-dom'
import { AppLayout } from './AppLayout'
import { FrameExtractorPage } from '../features/frame-extractor/components/FrameExtractorPage'
import { CropLabPage } from '../features/crop-lab/components/CropLabPage'
import { TextArtPage } from '../features/text-art/components/TextArtPage'

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <Navigate to="/frames" replace /> },
      { path: 'frames', element: <FrameExtractorPage /> },
      { path: 'crop', element: <CropLabPage /> },
      { path: 'textart', element: <TextArtPage /> },
    ],
  },
]
