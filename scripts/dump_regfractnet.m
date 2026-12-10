%% ===========================================================================
%  dump_regfractnet.m
%  Vuelca la red entrenada a archivos .mat simples, uno por capa, sin ambigüedad.
%
%  USO (en la carpeta donde está net.mat):
%      >> dump_regfractnet
%
%  Genera:
%      layers_summary.txt   -> resumen legible de la arquitectura
%      layer_XX_<Name>.mat  -> un archivo por capa con TODAS sus propiedades numéricas
%      capa01_ImageInputLayer.mat  (incluye AverageImage, la clave de la normalización)
%
%  NOTA: los archivos .mat se guardan con la compresión por defecto de MATLAB,
%        que es exactamente lo que mi lector ya sabe procesar.
% ===========================================================================

function dump_regfractnet()
    if exist('net.mat', 'file') ~= 2
        error('No se encuentra net.mat en la carpeta actual: %s', pwd);
    end

    S   = load('net.mat');
    net = S.net;
    L   = net.Layers;
    K   = numel(L);

    fid = fopen('layers_summary.txt', 'w');
    fprintf(fid, 'CLASE DE LA RED : %s\n', class(net));
    fprintf(fid, 'NUMERO DE CAPAS: %d\n\n', K);

    for k = 1:K
        lk = L{k};
        fprintf(fid, '=== CAPA %02d ===\n', k);
        fprintf(fid, '  Clase      : %s\n', class(lk));
        fprintf(fid, '  Nombre     : %s\n', lk.Name);
        if isprop(lk, 'Normalization') && isa(lk, 'nnet.cnn.layer.ImageInputLayer')
            fprintf(fid, '  InputSize  : %s\n', mat2str(lk.InputSize));
            fprintf(fid, '  Normaliz.  : %s\n', char(lk.Normalization));
            fprintf(fid, '  AverageImage (tamano): %s\n', mat2str(size(lk.AverageImage)));
            fprintf(fid, '  AverageImage (valor): %s\n', mat2str(lk.AverageImage, 8));
        end
        fprintf(fid, '  Propiedades: %s\n', strjoin(lk.Properties(:)', ', '));
        fprintf(fid, '\n');
    end
    fclose(fid);

    for k = 1:K
        lk     = L{k};
        props  = lk.Properties(:)';
        fields = {};

        for p = 1:numel(props)
            try
                v = lk.(props{p});
            catch
                continue
            end
            if (isnumeric(v) || islogical(v)) && ~isempty(v)
                s = struct();
                s.(props{p}) = v;
                fn = sprintf('capa%02d_%s.mat', k, lk.Name);
                save(fn, '-struct', 's', '-append');
                fields{end+1} = props{p}; %#ok<AGROW>
            end
        end

        if isempty(fields)
            continue
        end
        % refichero limpio: una capa por archivo
        fn = sprintf('capa%02d_%s.mat', k, lk.Name);
        s = struct();
        for j = 1:numel(fields)
            s.(fields{j}) = lk.(fields{j});
        end
        save(fn, '-struct', 's');

        fprintf('capa %02d  %-28s -> %s\n', k, lk.Name, fn);
        fprintf('            propiedades numericas: %s\n\n', strjoin(fields, ', '));
    end

    %% ---- Comprobacion: salida real del modelo para una imagen de prueba ----
    if exist('test.tif', 'file') == 2
        img = imread('test.tif');
        if size(img, 3) > 1
            img = rgb2gray(img);
        end
        pred = predict(net, img);
        fid = fopen('predict_test.txt', 'w');
        fprintf(fid, 'tamano imagen: %s\n', mat2str(size(img)));
        fprintf(fid, 'PREDICT = %.10f\n', pred);
        fclose(fid);
        fprintf('\nPREDICT sobre test.tif = %.10f  (guardado en predict_test.txt)\n', pred);
    else

        fprintf('Coloca un test.tif de 128x128 en esta carpeta para obter PREDICT.\n');
    end

    fprintf('\nListo. Envia todos los archivos capa*.mat, layers_summary.txt y test.tif.\n');
end